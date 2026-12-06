import "server-only";
import { and, count, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { AnswerError, answerToText, isInput, parseAnswer, type AnswerValue } from "@/lib/forms/fields";
import { getPublishedForm, type Field } from "./forms";

const { forms, responses, answers, responseThemes } = schema;

export class SubmissionError extends Error {
  constructor(
    message: string,
    public questionId?: string,
  ) {
    super(message);
  }
}

/** Flattens answers into the document that gets embedded and keyword-indexed. */
function toContent(fields: Field[], values: Map<string, AnswerValue>) {
  return fields
    .filter((f) => values.has(f.id))
    .map((f) => `${f.label}: ${answerToText(f, values.get(f.id)!)}`)
    .join("\n");
}

export async function submitResponse(slug: string, raw: Record<string, unknown>) {
  const form = await getPublishedForm(slug);
  if (!form) throw new SubmissionError("This form isn't accepting responses");

  const values = new Map<string, AnswerValue>();
  for (const field of form.fields.filter((f) => isInput(f.type))) {
    let value: AnswerValue | undefined;
    try {
      value = parseAnswer(field, raw[field.id]);
    } catch (error) {
      if (error instanceof AnswerError) throw new SubmissionError(error.message, field.id);
      throw error;
    }
    if (value === undefined) {
      if (field.required) throw new SubmissionError("This question is required", field.id);
      continue;
    }
    values.set(field.id, value);
  }
  if (values.size === 0) throw new SubmissionError("Answer at least one question");

  // Follow-ups dig into open answers, so there has to be one.
  const canFollowUp = form.settings.followUps > 0 && form.fields.some((f) => f.type === "long_text" && values.has(f.id));

  return db.transaction(async (tx) => {
    const [response] = await tx
      .insert(responses)
      .values({ formId: form.id, content: toContent(form.fields, values) })
      .returning({ id: responses.id, formId: responses.formId });
    await tx
      .insert(answers)
      .values([...values].map(([questionId, value]) => ({ responseId: response.id, questionId, value })));
    return { ...response, canFollowUp };
  });
}

export const PAGE_SIZE = 25;

async function owns(ownerId: string, formId: string) {
  const row = await db.query.forms.findFirst({
    where: and(eq(forms.id, formId), eq(forms.ownerId, ownerId)),
    columns: { id: true },
  });
  return Boolean(row);
}

/**
 * One page of responses, newest first, optionally filtered by a full-text search and a theme.
 * Returns nothing if the form isn't owned by `ownerId`.
 */
export async function listResponsesPage(ownerId: string, formId: string, { page = 1, q = "", themeId }: { page?: number; q?: string; themeId?: string }) {
  if (!(await owns(ownerId, formId))) return { rows: [], total: 0, page: 1, pages: 1 };

  const query = q.trim().slice(0, 200);
  const where = and(
    eq(responses.formId, formId),
    query ? sql`${responses.search} @@ websearch_to_tsquery('english', ${query})` : undefined,
    themeId
      ? inArray(responses.id, db.select({ id: responseThemes.responseId }).from(responseThemes).where(eq(responseThemes.themeId, themeId)))
      : undefined,
  );

  const [{ n: total }] = await db.select({ n: count() }).from(responses).where(where);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);

  const rows = await db.query.responses.findMany({
    where,
    columns: { id: true, submittedAt: true, followUps: true },
    with: { answers: { columns: { questionId: true, value: true } } },
    orderBy: [desc(responses.submittedAt), desc(responses.id)],
    limit: PAGE_SIZE,
    offset: (current - 1) * PAGE_SIZE,
  });
  return { rows, total, page: current, pages };
}

export type ResponseRow = Awaited<ReturnType<typeof listResponsesPage>>["rows"][number];

/**
 * Walks every response in batches (keyset pagination), for exports.
 * The caller must have checked ownership.
 */
export async function* iterateResponses(formId: string, batchSize = 2000): AsyncGenerator<ResponseRow[]> {
  let cursor: { submittedAt: Date; id: string } | null = null;
  for (;;) {
    const c: { submittedAt: Date; id: string } | null = cursor;
    const batch: ResponseRow[] = await db.query.responses.findMany({
      where: c
        ? and(
            eq(responses.formId, formId),
            or(lt(responses.submittedAt, c.submittedAt), and(eq(responses.submittedAt, c.submittedAt), lt(responses.id, c.id))),
          )
        : eq(responses.formId, formId),
      columns: { id: true, submittedAt: true, followUps: true },
      with: { answers: { columns: { questionId: true, value: true } } },
      orderBy: [desc(responses.submittedAt), desc(responses.id)],
      limit: batchSize,
    });
    if (batch.length === 0) return;
    yield batch;
    if (batch.length < batchSize) return;
    const last: ResponseRow = batch[batch.length - 1];
    cursor = { submittedAt: last.submittedAt, id: last.id };
  }
}

/** Caller must have checked ownership. */
export async function countResponses(formId: string) {
  const [{ n }] = await db.select({ n: count() }).from(responses).where(eq(responses.formId, formId));
  return n;
}

/** Whether anyone has answered an AI follow-up. Caller must have checked ownership. */
export async function hasFollowUps(formId: string) {
  const row = await db.query.responses.findFirst({
    where: and(eq(responses.formId, formId), sql`jsonb_array_length(${responses.followUps}) > 0`),
    columns: { id: true },
  });
  return Boolean(row);
}
