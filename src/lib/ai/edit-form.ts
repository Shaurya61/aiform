import "server-only";
import { z } from "zod";
import type { FormEdit } from "@/lib/forms/ai-edit";
import { DESIGN_RULES, THEME_PRESETS, formSettingsSchema, hasLowContrast, themeSchema, type FormSettings, type Theme } from "@/lib/forms/design";
import { FIELD_TYPES, type FieldInput } from "@/lib/forms/fields";
import { AIError, generateJSON } from "./gemini";
import { FIELD_PROPERTIES, FORM_RULES, toField, type GeneratedField } from "./generate-form";

// The draft is only context for the AI, so half-typed values in the editor are fine here.
export const editRequestSchema = z.object({
  request: z.string().trim().min(2, "Describe the change you want.").max(2000),
  history: z.array(z.object({ request: z.string().max(2000), reply: z.string().max(2000) })).max(6),
  form: z.object({
    title: z.string().max(300),
    description: z.string().max(3000),
    fields: z
      .array(
        z.object({
          key: z.string().max(40),
          type: z.enum(FIELD_TYPES),
          label: z.string().max(400),
          description: z.string().max(1500),
          required: z.boolean(),
          settings: z.record(z.unknown()),
        }),
      )
      .max(100, "Forms can have up to 100 fields"),
    theme: themeSchema.catch(themeSchema.parse({})),
    settings: formSettingsSchema.catch(formSettingsSchema.parse({})),
  }),
});

export type EditRequest = z.infer<typeof editRequestSchema>;

const THEME_KEYS = Object.keys(themeSchema.shape) as (keyof Theme)[];
const isThemeKey = (k: string): k is keyof Theme => (THEME_KEYS as string[]).includes(k);

const FORM_PROPERTIES = [
  "title",
  "description",
  "preset",
  ...THEME_KEYS,
  "layout",
  "showProgress",
  "submitLabel",
  "thankYouTitle",
  "thankYouMessage",
  "thankYouButtonLabel",
  "thankYouButtonUrl",
];

type Raw = {
  formChanges?: { property: string; value: string }[];
  questionChanges?: { key: string; property: keyof GeneratedField; value: string; options?: string[] }[];
  addQuestions?: (GeneratedField & { ref: string; after: string })[];
  moveQuestions?: { key: string; after: string }[];
  removeQuestions?: string[];
  reply?: string;
};

const str = { type: "STRING" };
const list = (properties: Record<string, unknown>, required: string[]) => ({ type: "ARRAY", items: { type: "OBJECT", properties, required } });

// One entry per change, every list required, reply last: given optional properties instead, Gemini
// tends to leave out parts of a multi-step request and still claim it did them.
const PROPERTIES = {
  formChanges: list({ property: { type: "STRING", enum: FORM_PROPERTIES }, value: str }, ["property", "value"]),
  questionChanges: list(
    { key: str, property: { type: "STRING", enum: Object.keys(FIELD_PROPERTIES) }, value: str, options: { type: "ARRAY", items: str } },
    ["key", "property", "value"],
  ),
  addQuestions: list({ ref: str, after: str, ...FIELD_PROPERTIES }, ["ref", "after", "type", "label"]),
  moveQuestions: list({ key: str, after: str }, ["key", "after"]),
  removeQuestions: { type: "ARRAY", items: str },
  reply: str,
};

const SCHEMA = { type: "OBJECT", properties: PROPERTIES, required: Object.keys(PROPERTIES), propertyOrdering: Object.keys(PROPERTIES) };

/** Collects a question's property changes into the shape toField takes. */
function toChange(changes: NonNullable<Raw["questionChanges"]>): Partial<GeneratedField> {
  const out: Record<string, unknown> = {};
  for (const { property, value, options } of changes) {
    if (property === "options") out.options = options ?? [];
    else if (property === "required") out.required = value.toLowerCase() === "true";
    else if (["INTEGER", "NUMBER"].includes(FIELD_PROPERTIES[property]?.type)) {
      if (value.trim() && Number.isFinite(Number(value))) out[property] = Number(value);
    } else out[property] = value;
    // Switching to a choice type often brings its options along in the same entry.
    if (options?.length) out.options = options;
  }
  return out;
}

const SYSTEM = `You edit an existing online form. You get the current form, the recent conversation and a new request. Return only what should change.

How to edit:
- Change only what the request asks for.
- formChanges: one entry per changed form or design property. An empty value clears it. layout is "classic" (all on a page) or "focus" (one question at a time).
- questionChanges: one entry per changed property of an existing question, found by its "key". A question that changes in three ways gets three entries. Booleans are "true" or "false". For property "options", leave value empty and give the full new list in options.
- addQuestions: give each a new ref ("new1", "new2", …) and say where it goes with "after": a question key, an earlier ref, "start" or "end".
- moveQuestions run in order; "after" works the same way.
- To change or reword a question, use questionChanges. Never remove and re-add it: removing a question deletes the answers people already gave.
- Carry out every part of the request; lists with nothing to change are empty. Put new questions in addQuestions.
- reply: one short plain sentence saying what you changed. If the request is unclear, impossible here, or just a question, change nothing and say so in reply. If part of it can't be done (e.g. a logo without a link), say what you need.

${DESIGN_RULES}

${FORM_RULES}
- Keep the form's current language unless asked to translate it.`;

const URLS = /https?:\/\/[^\s"'<>]+/gi;

export async function editForm({ request, history, form }: EditRequest): Promise<FormEdit> {
  const raw = await generateJSON<Raw>({
    system: SYSTEM,
    prompt: JSON.stringify({ currentForm: form, conversation: history, request }),
    schema: SCHEMA,
    temperature: 0.3,
  });
  if (!raw || typeof raw !== "object") throw new AIError("The AI returned an unexpected answer. Try again.");

  let skipped = 0;

  // Links must come from the user; models make up plausible ones that don't load.
  const given = new Set(
    [request, ...history.map((h) => h.request)].flatMap((t) => t.match(URLS) ?? []).flatMap((u) => [u, u.replace(/[),.;!?\]]+$/, "")]),
  );
  for (const u of [form.theme.logoUrl, form.theme.coverUrl, form.theme.backgroundUrl, form.settings.thankYou.buttonUrl]) given.add(u);
  const allowedLink = (url: string) => url === "" || given.has(url);

  let title: string | undefined;
  let description: string | undefined;
  let theme: Partial<Theme> = {};
  const settings: FormEdit["settings"] = {};
  const thankYou: Partial<FormSettings["thankYou"]> = {};

  // Presets first, so specific picks in the same request win.
  const formChanges = [...(raw.formChanges ?? [])].sort((a, b) => Number(b.property === "preset") - Number(a.property === "preset"));
  for (const { property, value: rawValue } of formChanges) {
    const value = (rawValue ?? "").trim();
    if (isThemeKey(property)) {
      // Design: every value has to pass the same schema the Design tab saves through.
      const isLink = property === "logoUrl" || property === "coverUrl" || property === "backgroundUrl";
      const parsed = themeSchema.shape[property].safeParse(/^#/.test(value) ? value.toUpperCase() : value);
      if (parsed.success && (!isLink || allowedLink(value))) theme = { ...theme, [property]: parsed.data };
      else skipped++;
      continue;
    }
    switch (property) {
      case "preset": {
        const preset = THEME_PRESETS.find((p) => p.name.toLowerCase() === value.toLowerCase());
        if (preset) theme = { ...theme, ...preset.theme };
        else skipped++;
        break;
      }
      case "title":
        if (value) title = value.slice(0, 200);
        break;
      case "description":
        description = value.slice(0, 2000);
        break;
      case "layout":
        if (value === "classic" || value === "focus") settings.layout = value;
        else skipped++;
        break;
      case "showProgress":
        settings.showProgress = value.toLowerCase() === "true";
        break;
      case "submitLabel":
        if (value) settings.submitLabel = value.slice(0, 40);
        break;
      case "thankYouTitle":
        if (value) thankYou.title = value.slice(0, 120);
        break;
      case "thankYouMessage":
        thankYou.message = value.slice(0, 1000);
        break;
      case "thankYouButtonLabel":
        thankYou.buttonLabel = value.slice(0, 40);
        break;
      case "thankYouButtonUrl":
        if (allowedLink(value)) thankYou.buttonUrl = value;
        else skipped++;
        break;
    }
  }

  // The AI may not make a readable form unreadable: fall back to automatic colors.
  if (hasLowContrast({ ...form.theme, ...theme }) && !hasLowContrast(form.theme)) {
    theme = { ...theme, textColor: "", surfaceColor: "", gradientColor: "" };
    skipped++;
  }

  const byKey = new Map(form.fields.map((f) => [f.key, f]));
  const removes = (raw.removeQuestions ?? []).filter((k) => byKey.has(k));

  const updates: FormEdit["updates"] = [];
  const questionChanges = raw.questionChanges ?? [];
  for (const key of new Set(questionChanges.map((c) => c.key))) {
    const current = byKey.get(key);
    const change = toChange(questionChanges.filter((c) => c.key === key));
    const field = current && toField(change, { ...current, description: change.description ?? current.description } as FieldInput);
    if (field) updates.push({ key, field });
    else skipped++;
  }

  const adds: FormEdit["adds"] = [];
  const room = 100 - (form.fields.length - removes.length);
  for (const { ref, after, ...g } of raw.addQuestions ?? []) {
    const field = adds.length < room ? toField(g) : null;
    if (field) adds.push({ ref, after, field });
    else skipped++;
  }

  return {
    reply: (raw.reply ?? "").trim().slice(0, 1000),
    title,
    description,
    theme,
    settings,
    thankYou,
    updates,
    adds,
    moves: raw.moveQuestions ?? [],
    removes,
    skipped,
  };
}
