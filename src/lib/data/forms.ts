import "server-only";
import { randomBytes } from "crypto";
import { and, asc, count, desc, eq, gte, inArray, max, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Question } from "@/lib/db/schema";
import { formSettingsSchema, themeSchema, type FormSettings, type Theme } from "@/lib/forms/design";
import { FIELD_TYPES, settingsSchemas, type Field, type FieldInput } from "@/lib/forms/fields";
import { FREE_PLAN, PlanLimitError, formLimitMessage } from "@/lib/plans";
import type { FormInput } from "@/lib/validators";

const { forms, questions, responses } = schema;

const SLUG_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function newSlug() {
  return Array.from(randomBytes(10), (b) => SLUG_ALPHABET[b % SLUG_ALPHABET.length]).join("");
}

export type { Field };

/** A stored field with its settings filled out to the current shape. */
export function toField(q: Question): Field {
  const type = (FIELD_TYPES as readonly string[]).includes(q.type) ? q.type : "short_text";
  const parsed = settingsSchemas[type].safeParse(q.settings);
  return {
    id: q.id,
    type,
    label: q.label,
    description: q.description,
    required: q.required,
    settings: parsed.success ? parsed.data : settingsSchemas[type].parse({}),
  } as Field;
}

export type FormDesign = { theme: Theme; settings: FormSettings };

function toDesign(row: { theme: unknown; settings: unknown }): FormDesign {
  const theme = themeSchema.safeParse(row.theme);
  const settings = formSettingsSchema.safeParse(row.settings);
  return {
    theme: theme.success ? theme.data : themeSchema.parse({}),
    settings: settings.success ? settings.data : formSettingsSchema.parse({}),
  };
}

export async function listForms(ownerId: string) {
  return db
    .select({
      id: forms.id,
      slug: forms.slug,
      title: forms.title,
      published: forms.published,
      createdAt: forms.createdAt,
      responseCount: count(responses.id),
      lastResponseAt: max(responses.submittedAt),
    })
    .from(forms)
    .leftJoin(responses, eq(responses.formId, forms.id))
    .where(eq(forms.ownerId, ownerId))
    .groupBy(forms.id)
    .orderBy(desc(forms.createdAt));
}

/** What the app sidebar shows: recently active forms and this month's activity. */
export async function getSidebarData(ownerId: string) {
  const all = await listForms(ownerId);
  const activity = (f: (typeof all)[number]) => new Date(f.lastResponseAt ?? f.createdAt).getTime();
  const recent = [...all].sort((a, b) => activity(b) - activity(a)).slice(0, 7);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [month] = await db
    .select({ n: count(responses.id) })
    .from(responses)
    .innerJoin(forms, eq(forms.id, responses.formId))
    .where(and(eq(forms.ownerId, ownerId), gte(responses.submittedAt, monthStart)));

  return {
    formCount: all.length,
    responsesThisMonth: month?.n ?? 0,
    recent: recent.map((f) => ({ id: f.id, title: f.title, published: f.published, responseCount: f.responseCount })),
  };
}

export type SidebarData = Awaited<ReturnType<typeof getSidebarData>>;

/** Returns null when the form doesn't exist or isn't owned by `ownerId`. */
export async function getOwnedForm(ownerId: string, formId: string) {
  const row = await db.query.forms.findFirst({
    where: and(eq(forms.id, formId), eq(forms.ownerId, ownerId)),
    with: { questions: { orderBy: asc(questions.position) } },
  });
  if (!row) return null;
  const { questions: qs, theme: _t, settings: _s, ...rest } = row;
  return { ...rest, ...toDesign(row), fields: qs.map(toField) };
}

/** Public lookup for the respondent-facing page. Unpublished forms are hidden. */
export async function getPublishedForm(slug: string) {
  const row = await db.query.forms.findFirst({
    where: and(eq(forms.slug, slug), eq(forms.published, true)),
    columns: { id: true, title: true, description: true, theme: true, settings: true },
    with: { questions: { orderBy: asc(questions.position) } },
  });
  if (!row) return null;
  return { id: row.id, title: row.title, description: row.description, ...toDesign(row), fields: row.questions.map(toField) };
}

export type PublicFormData = NonNullable<Awaited<ReturnType<typeof getPublishedForm>>>;

const fieldRow = ({ id: _id, ...f }: FieldInput, formId: string, position: number) => ({ ...f, formId, position });

export async function countForms(ownerId: string) {
  const [{ n }] = await db.select({ n: count() }).from(forms).where(eq(forms.ownerId, ownerId));
  return n;
}

export async function createForm(ownerId: string, input: FormInput) {
  return db.transaction(async (tx) => {
    // Lock the owner's row so concurrent creates can't both slip under the limit.
    await tx.execute(sql`SELECT id FROM users WHERE id = ${ownerId} FOR UPDATE`);
    const [{ n }] = await tx.select({ n: count() }).from(forms).where(eq(forms.ownerId, ownerId));
    if (n >= FREE_PLAN.maxForms) throw new PlanLimitError(formLimitMessage);

    const [form] = await tx
      .insert(forms)
      .values({
        ownerId,
        slug: newSlug(),
        title: input.title,
        description: input.description,
        theme: input.theme,
        settings: input.settings,
      })
      .returning();
    if (input.fields.length) await tx.insert(questions).values(input.fields.map((f, i) => fieldRow(f, form.id, i)));
    return form;
  });
}

/**
 * Syncs the form's fields with `input`: fields carrying a known id are updated
 * in place (answers stay attached), new ones are inserted, and missing ones are
 * deleted along with their answers.
 */
export async function updateForm(ownerId: string, formId: string, input: FormInput) {
  return db.transaction(async (tx) => {
    const [form] = await tx
      .update(forms)
      .set({
        title: input.title,
        description: input.description,
        theme: input.theme,
        settings: input.settings,
        updatedAt: new Date(),
      })
      .where(and(eq(forms.id, formId), eq(forms.ownerId, ownerId)))
      .returning();
    if (!form) return null;

    const existingIds = new Set(
      (await tx.select({ id: questions.id }).from(questions).where(eq(questions.formId, formId))).map((q) => q.id),
    );
    const keptIds = new Set<string>();

    for (const [position, field] of input.fields.entries()) {
      if (field.id && existingIds.has(field.id)) {
        keptIds.add(field.id);
        await tx.update(questions).set(fieldRow(field, formId, position)).where(eq(questions.id, field.id));
      } else {
        await tx.insert(questions).values(fieldRow(field, formId, position));
      }
    }
    const removed = [...existingIds].filter((id) => !keptIds.has(id));
    if (removed.length) await tx.delete(questions).where(inArray(questions.id, removed));
    return form;
  });
}

export async function setPublished(ownerId: string, formId: string, published: boolean) {
  const [form] = await db
    .update(forms)
    .set({ published, updatedAt: new Date() })
    .where(and(eq(forms.id, formId), eq(forms.ownerId, ownerId)))
    .returning({ id: forms.id });
  return Boolean(form);
}

export async function deleteForm(ownerId: string, formId: string) {
  const deleted = await db
    .delete(forms)
    .where(and(eq(forms.id, formId), eq(forms.ownerId, ownerId)))
    .returning({ id: forms.id });
  return deleted.length > 0;
}
