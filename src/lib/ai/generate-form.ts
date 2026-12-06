import "server-only";
import { DESIGN_RULES, THEME_PRESETS, defaultFormSettings, defaultTheme, formSettingsSchema } from "@/lib/forms/design";
import { FIELD_META, FIELD_TYPES, defaultSettings, fieldSchema, hasOptions, type FieldInput, type FieldType } from "@/lib/forms/fields";
import type { FormInput } from "@/lib/validators";
import { AIError, generateJSON } from "./gemini";

export type GeneratedField = {
  type: FieldType;
  label: string;
  description?: string;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  maxSelections?: number;
  numberMin?: number;
  numberMax?: number;
  ratingMax?: number;
  ratingStyle?: string;
  scaleMin?: number;
  scaleMax?: number;
  minLabel?: string;
  maxLabel?: string;
};

type Generated = {
  title: string;
  description: string;
  theme: string;
  layout: "classic" | "focus";
  submitLabel: string;
  thankYouTitle: string;
  thankYouMessage: string;
  fields: GeneratedField[];
};

const str = { type: "STRING" };

export const FIELD_PROPERTIES: Record<string, { type: string; [k: string]: unknown }> = {
  type: { type: "STRING", enum: [...FIELD_TYPES] },
  label: str,
  description: str,
  required: { type: "BOOLEAN" },
  placeholder: str,
  options: { type: "ARRAY", items: str },
  maxSelections: { type: "INTEGER" },
  numberMin: { type: "NUMBER" },
  numberMax: { type: "NUMBER" },
  ratingMax: { type: "INTEGER" },
  ratingStyle: { type: "STRING", enum: ["stars", "numbers"] },
  scaleMin: { type: "INTEGER" },
  scaleMax: { type: "INTEGER" },
  minLabel: str,
  maxLabel: str,
};

const SCHEMA = {
  type: "OBJECT",
  properties: {
    title: str,
    description: str,
    theme: { type: "STRING", enum: THEME_PRESETS.map((p) => p.name) },
    layout: { type: "STRING", enum: ["classic", "focus"] },
    submitLabel: str,
    thankYouTitle: str,
    thankYouMessage: str,
    fields: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: FIELD_PROPERTIES,
        required: ["type", "label"],
      },
    },
  },
  required: ["title", "description", "theme", "layout", "submitLabel", "thankYouTitle", "thankYouMessage", "fields"],
};

/** Question-writing rules shared by the form generator and the AI editor. */
export const FORM_RULES = `Field types you can use:
${FIELD_TYPES.map((t) => `- ${t}: ${FIELD_META[t].label}, ${FIELD_META[t].hint}`).join("\n")}

Rules:
- Pick the most specific type: email for emails, phone for phones, url for links, number for quantities, date for dates, yes_no for binary questions, scale with 0-10 for NPS, rating for satisfaction.
- Choice types (single_choice, multi_choice, dropdown, ranking) need 2-12 clear, non-overlapping options. Use dropdown for long lists (countries, many options).
- Write short, neutral, friendly questions in plain language. No leading questions. Sentence case.
- Mark only truly necessary fields as required.
- Use a "section" field (label = section title) to split forms longer than ~7 questions into logical pages.
- layout "focus" (one question at a time) suits short, conversational surveys; "classic" suits registrations, applications and anything with many fields.
- Never use placeholders like [Date], [Company] or {name}. If a detail is unknown, write the text so it isn't needed.`;

const SYSTEM = `You design excellent online forms. Given a request, produce a complete, ready-to-publish form.

${FORM_RULES}
- Keep forms focused: usually 4-10 questions.
- Choose a theme that fits the tone. Write a specific submit label (e.g. "Register", "Send application") and a warm, specific thank-you message.

${DESIGN_RULES}
Here you pick the look by preset name only.

- Write in the same language as the request.`;

/** Turns the AI's field into a valid one, or null. With `base`, anything the AI left out keeps its current value. */
export function toField(g: Partial<GeneratedField>, base?: FieldInput): FieldInput | null {
  const type = g.type ?? base?.type;
  if (!type || !(FIELD_TYPES as readonly string[]).includes(type)) return null;
  const settings: Record<string, unknown> = { ...defaultSettings(type), ...(base?.type === type ? base.settings : {}) };
  if (hasOptions(type)) {
    const carried = base && hasOptions(base.type) ? (base.settings as { options: string[] }).options : [];
    settings.options = (g.options ?? carried).map((o) => o.trim()).filter(Boolean).slice(0, 50);
  }
  if ("placeholder" in settings && g.placeholder) settings.placeholder = g.placeholder.slice(0, 200);
  // 0 means "no limit".
  if (type === "multi_choice" && g.maxSelections !== undefined) settings.maxSelections = g.maxSelections > 0 ? Math.min(g.maxSelections, 50) : null;
  if (type === "number") {
    if (g.numberMin !== undefined) settings.min = g.numberMin;
    if (g.numberMax !== undefined) settings.max = g.numberMax;
  }
  if (type === "rating") {
    if (g.ratingMax !== undefined) settings.max = g.ratingMax === 10 ? 10 : 5;
    if (g.ratingStyle === "stars" || g.ratingStyle === "numbers") settings.style = g.ratingStyle;
  }
  if (type === "scale") {
    if (g.scaleMin !== undefined) settings.min = g.scaleMin === 0 ? 0 : 1;
    if ([5, 7, 10].includes(g.scaleMax ?? 0)) settings.max = g.scaleMax;
    else if (base?.type !== "scale") settings.max = settings.min === 0 ? 10 : 5;
    if (g.minLabel !== undefined) settings.minLabel = g.minLabel.slice(0, 60);
    if (g.maxLabel !== undefined) settings.maxLabel = g.maxLabel.slice(0, 60);
  }
  const parsed = fieldSchema.safeParse({
    type,
    label: (g.label || base?.label || "").slice(0, 300),
    description: (g.description || base?.description || "").slice(0, 1000),
    required: type === "section" ? false : g.required ?? base?.required ?? false,
    settings,
  });
  return parsed.success ? (parsed.data as FieldInput) : null;
}

export async function generateForm(request: string): Promise<FormInput> {
  const g = await generateJSON<Generated>({ system: SYSTEM, prompt: request, schema: SCHEMA, temperature: 0.6 });

  const fields = (g.fields ?? []).map((f) => toField(f)).filter((f): f is FieldInput => f !== null).slice(0, 60);
  if (!fields.some((f) => f.type !== "section")) throw new AIError("Couldn’t draft questions from that. Try describing the form in more detail.");

  const preset = THEME_PRESETS.find((p) => p.name === g.theme) ?? THEME_PRESETS[0];
  const settings = formSettingsSchema.safeParse({
    layout: g.layout,
    showProgress: true,
    submitLabel: (g.submitLabel || "Submit").slice(0, 40),
    thankYou: {
      title: (g.thankYouTitle || defaultFormSettings.thankYou.title).slice(0, 120),
      message: (g.thankYouMessage ?? "").slice(0, 1000),
      buttonLabel: "",
      buttonUrl: "",
    },
  });

  return {
    title: (g.title || "Untitled form").slice(0, 200),
    description: (g.description ?? "").slice(0, 2000),
    fields,
    theme: { ...defaultTheme, ...preset.theme },
    settings: settings.success ? settings.data : defaultFormSettings,
  };
}
