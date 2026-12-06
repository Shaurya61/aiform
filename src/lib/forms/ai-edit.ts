import { DESIGN_CHOICES, type DesignChoice, type FormSettings, type Theme } from "./design";
import type { FieldInput } from "./fields";

/**
 * A validated set of changes from the AI editor. Questions are addressed by the
 * builder's keys, so anything the AI didn't mention stays exactly as it was
 * (and saved questions keep their ids, which keeps their answers attached).
 */
export type FormEdit = {
  reply: string;
  title?: string;
  description?: string;
  theme: Partial<Theme>;
  settings: Partial<Omit<FormSettings, "thankYou">>;
  thankYou: Partial<FormSettings["thankYou"]>;
  updates: { key: string; field: FieldInput }[];
  /** `after` is a question key, another new question's `ref`, "start" or "end". */
  adds: { ref: string; after: string; field: FieldInput }[];
  moves: { key: string; after: string }[];
  removes: string[];
  /** Requested changes that failed validation and were left out. */
  skipped: number;
};

export type KeyedField = FieldInput & { key: string };

export type FormDraft = {
  title: string;
  description: string;
  fields: KeyedField[];
  theme: Theme;
  settings: FormSettings;
};

const THEME_LABELS: Record<Exclude<keyof Theme, DesignChoice>, string> = {
  accent: "accent color",
  background: "background color",
  textColor: "text color",
  surfaceColor: "field color",
  gradientColor: "gradient color",
  font: "font",
  headingFont: "heading font",
  backgroundUrl: "background image",
  logoUrl: "logo",
  coverUrl: "cover image",
};

const themeLabel = (k: keyof Theme) => (k in DESIGN_CHOICES ? DESIGN_CHOICES[k as DesignChoice].label.toLowerCase() : THEME_LABELS[k as keyof typeof THEME_LABELS]);

const SETTING_LABELS = { layout: "layout", showProgress: "progress bar", submitLabel: "submit button" };

const changedKeys = <T extends object>(patch: Partial<T>, current: T) =>
  (Object.keys(patch) as (keyof T)[]).filter((k) => patch[k] !== undefined && patch[k] !== current[k]);

const sameField = (a: FieldInput, b: FieldInput) => {
  const pick = ({ type, label, description, required, settings }: FieldInput) =>
    JSON.stringify([type, label, description, required, Object.entries(settings).sort(([x], [y]) => x.localeCompare(y))]);
  return pick(a) === pick(b);
};

/**
 * Applies an edit to the builder's current draft. `changes` describes what really
 * changed, worked out here rather than taken from the AI's own account of it.
 */
export function applyEdit(draft: FormDraft, edit: FormEdit, newKey: () => string) {
  const changes: string[] = [];
  let firstTouched: string | null = null;
  let removedSaved = 0;
  const name = (f: FieldInput) => `“${f.label || "Untitled"}”`;

  let fields = draft.fields.map((f) => {
    const update = edit.updates.find((u) => u.key === f.key);
    if (!update || sameField(f, update.field)) return f;
    firstTouched ??= f.key;
    changes.push(`Updated ${name(update.field)}`);
    return { ...update.field, id: f.id, key: f.key } as KeyedField;
  });

  for (const key of edit.removes) {
    const gone = fields.find((f) => f.key === key);
    if (!gone) continue;
    if (gone.id) removedSaved++;
    changes.push(`Removed ${name(gone)}`);
  }

  // Keep removed questions in place until the end: others may be positioned after them.
  const refs = new Map<string, string>();
  const place = (field: KeyedField, after: string) => {
    if (after === "start") return void (fields = [field, ...fields]);
    const at = fields.findIndex((f) => f.key === (refs.get(after) ?? after));
    fields = at < 0 ? [...fields, field] : [...fields.slice(0, at + 1), field, ...fields.slice(at + 1)];
  };

  for (const add of edit.adds) {
    const key = newKey();
    place({ ...add.field, id: undefined, key } as KeyedField, add.after);
    refs.set(add.ref, key);
    firstTouched ??= key;
    changes.push(`Added ${name(add.field)}`);
  }

  for (const move of edit.moves) {
    const key = refs.get(move.key) ?? move.key;
    const field = fields.find((f) => f.key === key);
    const target = refs.get(move.after) ?? move.after;
    if (!field || target === key) continue;
    // An unknown target would silently send the question to the end; leave it put instead.
    if (target !== "start" && target !== "end" && !fields.some((f) => f.key === target)) continue;
    const before = fields.map((f) => f.key).join();
    fields = fields.filter((f) => f.key !== key);
    place(field, move.after);
    if (fields.map((f) => f.key).join() !== before) changes.push(`Moved ${name(field)}`);
  }

  fields = fields.filter((f) => !edit.removes.includes(f.key));
  if (firstTouched && !fields.some((f) => f.key === firstTouched)) firstTouched = null;

  if (edit.title !== undefined && edit.title !== draft.title) changes.push("Changed the title");
  if (edit.description !== undefined && edit.description !== draft.description) changes.push("Changed the intro");
  const look = changedKeys(edit.theme, draft.theme);
  if (look.length) changes.push(`Design: ${look.map(themeLabel).join(", ")}`);
  const opts = changedKeys(edit.settings, draft.settings) as (keyof typeof SETTING_LABELS)[];
  if (opts.length) changes.push(`Settings: ${opts.map((k) => SETTING_LABELS[k]).join(", ")}`);
  if (changedKeys(edit.thankYou, draft.settings.thankYou).length) changes.push("Changed the thank-you screen");

  const next: FormDraft = {
    title: edit.title ?? draft.title,
    description: edit.description ?? draft.description,
    fields,
    theme: { ...draft.theme, ...edit.theme },
    settings: { ...draft.settings, ...edit.settings, thankYou: { ...draft.settings.thankYou, ...edit.thankYou } },
  };
  return { next, changes, firstTouched: firstTouched as string | null, removedSaved };
}
