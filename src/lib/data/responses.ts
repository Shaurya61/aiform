import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { AnswerError, answerToText, isInput, parseAnswer, type AnswerValue } from "@/lib/forms/fields";
import { getPublishedForm, type Field } from "./forms";

const { forms, responses, answers } = schema;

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

  return db.transaction(async (tx) => {
    const [response] = await tx
      .insert(responses)
      .values({ formId: form.id, content: toContent(form.fields, values) })
      .returning({ id: responses.id, formId: responses.formId });
    await tx
      .insert(answers)
      .values([...values].map(([questionId, value]) => ({ responseId: response.id, questionId, value })));
    return response;
  });
}

/** Responses for a form the caller owns, newest first. Empty if not owned. */
export async function listResponses(ownerId: string, formId: string) {
  const owned = await db.query.forms.findFirst({
    where: and(eq(forms.id, formId), eq(forms.ownerId, ownerId)),
    columns: { id: true },
  });
  if (!owned) return [];

  return db.query.responses.findMany({
    where: eq(responses.formId, formId),
    columns: { id: true, submittedAt: true },
    with: { answers: { columns: { questionId: true, value: true } } },
    orderBy: desc(responses.submittedAt),
  });
}
