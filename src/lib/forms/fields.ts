import { z } from "zod";

/**
 * The field registry: one place that defines every field type, its settings,
 * how answers are validated, and how they're turned into text. The builder,
 * the public form, submission handling, summaries and CSV export all read from here.
 */

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "url",
  "date",
  "rating",
  "scale",
  "single_choice",
  "multi_choice",
  "dropdown",
  "yes_no",
  "ranking",
  "section",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

const text = (max: number) => z.string().trim().max(max);
const options = z.array(text(200).min(1)).max(50);

export const settingsSchemas = {
  short_text: z.object({ placeholder: text(200).default(""), maxLength: z.number().int().min(1).max(1000).default(300) }),
  long_text: z.object({ placeholder: text(200).default(""), maxLength: z.number().int().min(1).max(10000).default(5000) }),
  email: z.object({ placeholder: text(200).default("") }),
  phone: z.object({ placeholder: text(200).default("") }),
  url: z.object({ placeholder: text(200).default("") }),
  number: z.object({
    placeholder: text(200).default(""),
    min: z.number().nullable().default(null),
    max: z.number().nullable().default(null),
  }),
  date: z.object({}),
  rating: z.object({ max: z.union([z.literal(5), z.literal(10)]).default(5), style: z.enum(["stars", "numbers"]).default("stars") }),
  scale: z.object({
    min: z.union([z.literal(0), z.literal(1)]).default(1),
    max: z.union([z.literal(5), z.literal(7), z.literal(10)]).default(5),
    minLabel: text(60).default(""),
    maxLabel: text(60).default(""),
  }),
  single_choice: z.object({ options: options.default([]) }),
  multi_choice: z.object({
    options: options.default([]),
    maxSelections: z.number().int().min(1).max(50).nullable().default(null),
  }),
  dropdown: z.object({ options: options.default([]) }),
  yes_no: z.object({}),
  ranking: z.object({ options: options.default([]) }),
  section: z.object({}),
} satisfies Record<FieldType, z.ZodTypeAny>;

export type FieldSettings<T extends FieldType = FieldType> = z.infer<(typeof settingsSchemas)[T]>;

export type FieldMeta = {
  label: string;
  hint: string;
  group: "Text" | "Choice" | "Scale" | "Other" | "Layout";
};

export const FIELD_META: Record<FieldType, FieldMeta> = {
  short_text: { label: "Short answer", hint: "A word or a sentence", group: "Text" },
  long_text: { label: "Long answer", hint: "Paragraphs and open thoughts", group: "Text" },
  email: { label: "Email", hint: "Checked for a valid address", group: "Text" },
  phone: { label: "Phone", hint: "A phone number", group: "Text" },
  url: { label: "Website", hint: "A link, checked for format", group: "Text" },
  number: { label: "Number", hint: "With optional min and max", group: "Text" },
  single_choice: { label: "Multiple choice", hint: "Pick one", group: "Choice" },
  multi_choice: { label: "Checkboxes", hint: "Pick any", group: "Choice" },
  dropdown: { label: "Dropdown", hint: "Pick one from a long list", group: "Choice" },
  yes_no: { label: "Yes / No", hint: "A quick binary answer", group: "Choice" },
  ranking: { label: "Ranking", hint: "Put options in order", group: "Choice" },
  rating: { label: "Rating", hint: "Stars or numbers, 5 or 10", group: "Scale" },
  scale: { label: "Opinion scale", hint: "0–10 or 1–5, with end labels", group: "Scale" },
  date: { label: "Date", hint: "A calendar date", group: "Other" },
  section: { label: "Section break", hint: "Start a new page", group: "Layout" },
};

export const FIELD_GROUPS = ["Text", "Choice", "Scale", "Other", "Layout"] as const;

export const CHOICE_TYPES = ["single_choice", "multi_choice", "dropdown", "ranking"] as const;
export const hasOptions = (t: FieldType): t is (typeof CHOICE_TYPES)[number] =>
  (CHOICE_TYPES as readonly string[]).includes(t);

/** Field types that hold an answer (everything except layout). */
export const isInput = (t: FieldType) => t !== "section";

// ---------------------------------------------------------------------------
// Field input (what the builder sends and the database stores)

const fieldBase = z.object({
  id: z.string().uuid().optional(),
  label: text(300),
  description: text(1000).default(""),
  required: z.boolean().default(false),
});

// Missing settings fall back to the type's defaults.
const variant = <T extends FieldType, S extends z.ZodTypeAny>(type: T, settings: S) =>
  fieldBase.extend({ type: z.literal(type), settings: z.preprocess((v) => v ?? {}, settings) as unknown as S });

const fieldVariants = z.discriminatedUnion("type", [
  variant("short_text", settingsSchemas.short_text),
  variant("long_text", settingsSchemas.long_text),
  variant("email", settingsSchemas.email),
  variant("phone", settingsSchemas.phone),
  variant("url", settingsSchemas.url),
  variant("number", settingsSchemas.number),
  variant("date", settingsSchemas.date),
  variant("rating", settingsSchemas.rating),
  variant("scale", settingsSchemas.scale),
  variant("single_choice", settingsSchemas.single_choice),
  variant("multi_choice", settingsSchemas.multi_choice),
  variant("dropdown", settingsSchemas.dropdown),
  variant("yes_no", settingsSchemas.yes_no),
  variant("ranking", settingsSchemas.ranking),
  variant("section", settingsSchemas.section),
]);

export type FieldInput = z.infer<typeof fieldVariants>;

export const fieldSchema = fieldVariants.superRefine((field, ctx) => {
  if (field.type !== "section" && !field.label) {
    ctx.addIssue({ code: "custom", message: "Write the question", path: ["label"] });
  }
  if (hasOptions(field.type) && (field.settings as { options: string[] }).options.length < 2) {
    ctx.addIssue({ code: "custom", message: "Add at least two options", path: ["settings", "options"] });
  }
});

export function defaultSettings<T extends FieldType>(type: T): FieldSettings<T> {
  const base = settingsSchemas[type].parse({}) as FieldSettings<T>;
  if (hasOptions(type)) return { ...base, options: ["Option 1", "Option 2"] } as FieldSettings<T>;
  return base;
}

// ---------------------------------------------------------------------------
// Answers

export type AnswerValue = string | number | string[];

export class AnswerError extends Error {}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{6,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isEmpty = (raw: unknown) =>
  raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "") || (Array.isArray(raw) && raw.length === 0);

/**
 * Validates and normalises a raw answer for a field. Returns undefined for an
 * empty answer (the caller decides whether that's allowed); throws AnswerError
 * with a respondent-facing message when the answer is invalid.
 */
export function parseAnswer(field: FieldInput, raw: unknown): AnswerValue | undefined {
  if (isEmpty(raw)) return undefined;
  const asString = () => {
    if (typeof raw !== "string") throw new AnswerError("Invalid answer");
    return raw.trim();
  };

  switch (field.type) {
    case "short_text":
    case "long_text":
      return asString().slice(0, field.settings.maxLength);
    case "email": {
      const v = asString().toLowerCase();
      if (!EMAIL.test(v) || v.length > 254) throw new AnswerError("Enter a valid email address");
      return v;
    }
    case "phone": {
      const v = asString();
      if (!PHONE.test(v)) throw new AnswerError("Enter a valid phone number");
      return v;
    }
    case "url": {
      let v = asString();
      if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
      try {
        const u = new URL(v);
        if (!u.hostname.includes(".")) throw new Error();
      } catch {
        throw new AnswerError("Enter a valid web address");
      }
      return v.slice(0, 2000);
    }
    case "number": {
      const n = typeof raw === "number" ? raw : Number(asString());
      if (!Number.isFinite(n)) throw new AnswerError("Enter a number");
      const { min, max } = field.settings;
      if (min !== null && n < min) throw new AnswerError(`Enter ${min} or more`);
      if (max !== null && n > max) throw new AnswerError(`Enter ${max} or less`);
      return n;
    }
    case "date": {
      const v = asString();
      if (!DATE.test(v) || Number.isNaN(Date.parse(v))) throw new AnswerError("Enter a valid date");
      return v;
    }
    case "rating": {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > field.settings.max) throw new AnswerError(`Pick 1 to ${field.settings.max}`);
      return n;
    }
    case "scale": {
      const n = Number(raw);
      const { min, max } = field.settings;
      if (!Number.isInteger(n) || n < min || n > max) throw new AnswerError(`Pick ${min} to ${max}`);
      return n;
    }
    case "single_choice":
    case "dropdown": {
      const v = asString();
      if (!field.settings.options.includes(v)) throw new AnswerError("Pick one of the options");
      return v;
    }
    case "yes_no": {
      const v = asString();
      if (v !== "Yes" && v !== "No") throw new AnswerError("Pick yes or no");
      return v;
    }
    case "multi_choice": {
      if (!Array.isArray(raw) || !raw.every((x) => typeof x === "string" && field.settings.options.includes(x)))
        throw new AnswerError("Pick from the options");
      const picked = field.settings.options.filter((o) => raw.includes(o));
      const { maxSelections } = field.settings;
      if (maxSelections !== null && picked.length > maxSelections) throw new AnswerError(`Pick up to ${maxSelections}`);
      return picked;
    }
    case "ranking": {
      const opts = field.settings.options;
      if (!Array.isArray(raw) || raw.length !== opts.length || new Set(raw).size !== opts.length || !raw.every((x) => opts.includes(x)))
        throw new AnswerError("Rank every option");
      return raw as string[];
    }
    case "section":
      return undefined;
  }
}

/** Human-readable answer, used for CSV export and the AI search document. */
export function answerToText(field: FieldInput, value: AnswerValue): string {
  switch (field.type) {
    case "rating":
      return `${value}/${field.settings.max}`;
    case "scale":
      return `${value} (${field.settings.min}–${field.settings.max})`;
    case "multi_choice":
      return (value as string[]).join(", ");
    case "ranking":
      return (value as string[]).map((v, i) => `${i + 1}. ${v}`).join(", ");
    default:
      return String(value);
  }
}

/** A saved field: always has an id. */
export type Field = FieldInput & { id: string };
