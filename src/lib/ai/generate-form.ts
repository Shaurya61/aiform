import "server-only";
import { THEME_PRESETS, defaultFormSettings, defaultTheme, formSettingsSchema } from "@/lib/forms/design";
import { FIELD_META, FIELD_TYPES, defaultSettings, fieldSchema, hasOptions, type FieldInput, type FieldType } from "@/lib/forms/fields";
import type { FormInput } from "@/lib/validators";
import { AIError, generateJSON } from "./gemini";

type GeneratedField = {
  type: FieldType;
  label: string;
  description?: string;
  required?: boolean;
  options?: string[];
  ratingMax?: number;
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
        properties: {
          type: { type: "STRING", enum: [...FIELD_TYPES] },
          label: str,
          description: str,
          required: { type: "BOOLEAN" },
          options: { type: "ARRAY", items: str },
          ratingMax: { type: "INTEGER" },
          scaleMin: { type: "INTEGER" },
          scaleMax: { type: "INTEGER" },
          minLabel: str,
          maxLabel: str,
        },
        required: ["type", "label"],
      },
    },
  },
  required: ["title", "description", "theme", "layout", "submitLabel", "thankYouTitle", "thankYouMessage", "fields"],
};

const SYSTEM = `You design excellent online forms. Given a request, produce a complete, ready-to-publish form.

Field types you can use:
${FIELD_TYPES.map((t) => `- ${t}: ${FIELD_META[t].label}, ${FIELD_META[t].hint}`).join("\n")}

Rules:
- Pick the most specific type: email for emails, phone for phones, url for links, number for quantities, date for dates, yes_no for binary questions, scale with 0-10 for NPS, rating for satisfaction.
- Choice types (single_choice, multi_choice, dropdown, ranking) need 2-12 clear, non-overlapping options. Use dropdown for long lists (countries, many options).
- Write short, neutral, friendly questions in plain language. No leading questions. Sentence case.
- Mark only truly necessary fields as required.
- Use a "section" field (label = section title) to split forms longer than ~7 questions into logical pages.
- Keep forms focused: usually 4-10 questions.
- layout "focus" (one question at a time) suits short, conversational surveys; "classic" suits registrations, applications and anything with many fields.
- Choose a theme that fits the tone. Write a specific submit label (e.g. "Register", "Send application") and a warm, specific thank-you message.
- Never use placeholders like [Date], [Company] or {name}. If a detail is unknown, write the text so it isn't needed.
- Write in the same language as the request.`;

function toField(g: GeneratedField): FieldInput | null {
  if (!(FIELD_TYPES as readonly string[]).includes(g.type)) return null;
  const settings: Record<string, unknown> = { ...defaultSettings(g.type) };
  if (hasOptions(g.type)) settings.options = (g.options ?? []).map((o) => o.trim()).filter(Boolean).slice(0, 50);
  if (g.type === "rating") settings.max = g.ratingMax === 10 ? 10 : 5;
  if (g.type === "scale") {
    settings.min = g.scaleMin === 0 ? 0 : 1;
    settings.max = [5, 7, 10].includes(g.scaleMax ?? 0) ? g.scaleMax : settings.min === 0 ? 10 : 5;
    settings.minLabel = (g.minLabel ?? "").slice(0, 60);
    settings.maxLabel = (g.maxLabel ?? "").slice(0, 60);
  }
  const parsed = fieldSchema.safeParse({
    type: g.type,
    label: (g.label ?? "").slice(0, 300),
    description: (g.description ?? "").slice(0, 1000),
    required: g.type === "section" ? false : Boolean(g.required),
    settings,
  });
  return parsed.success ? (parsed.data as FieldInput) : null;
}

export async function generateForm(request: string): Promise<FormInput> {
  const g = await generateJSON<Generated>({ system: SYSTEM, prompt: request, schema: SCHEMA, temperature: 0.6 });

  const fields = (g.fields ?? []).map(toField).filter((f): f is FieldInput => f !== null).slice(0, 60);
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
