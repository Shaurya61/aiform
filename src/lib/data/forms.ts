import "server-only";
import { randomBytes } from "crypto";
import { and, asc, count, desc, eq, inArray, max } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { FormInput } from "@/lib/validators";

const { forms, questions, responses } = schema;

const SLUG_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function newSlug() {
  return Array.from(randomBytes(10), (b) => SLUG_ALPHABET[b % SLUG_ALPHABET.length]).join("");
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

/** Returns null when the form doesn't exist or isn't owned by `ownerId`. */
export async function getOwnedForm(ownerId: string, formId: string) {
  return (
    (await db.query.forms.findFirst({
      where: and(eq(forms.id, formId), eq(forms.ownerId, ownerId)),
      with: { questions: { orderBy: asc(questions.position) } },
    })) ?? null
  );
}

/** Public lookup for the respondent-facing page. Unpublished forms are hidden. */
export async function getPublishedForm(slug: string) {
  return (
    (await db.query.forms.findFirst({
      where: and(eq(forms.slug, slug), eq(forms.published, true)),
      columns: { id: true, title: true, description: true },
      with: { questions: { orderBy: asc(questions.position) } },
    })) ?? null
  );
}

export async function createForm(ownerId: string, input: FormInput) {
  return db.transaction(async (tx) => {
    const [form] = await tx
      .insert(forms)
      .values({ ownerId, slug: newSlug(), title: input.title, description: input.description })
      .returning();
    await tx
      .insert(questions)
      .values(input.questions.map(({ id: _id, ...q }, position) => ({ ...q, formId: form.id, position })));
    return form;
  });
}

/**
 * Syncs the form's questions with `input`: questions carrying a known id are
 * updated in place (answers stay attached), new ones are inserted, and missing
 * ones are deleted along with their answers.
 */
export async function updateForm(ownerId: string, formId: string, input: FormInput) {
  return db.transaction(async (tx) => {
    const [form] = await tx
      .update(forms)
      .set({ title: input.title, description: input.description, updatedAt: new Date() })
      .where(and(eq(forms.id, formId), eq(forms.ownerId, ownerId)))
      .returning();
    if (!form) return null;

    const existingIds = new Set(
      (await tx.select({ id: questions.id }).from(questions).where(eq(questions.formId, formId))).map((q) => q.id),
    );
    const keptIds = new Set<string>();

    for (const [position, { id, ...q }] of input.questions.entries()) {
      if (id && existingIds.has(id)) {
        keptIds.add(id);
        await tx.update(questions).set({ ...q, position }).where(eq(questions.id, id));
      } else {
        await tx.insert(questions).values({ ...q, formId, position });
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
