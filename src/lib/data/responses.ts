import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { AnswerValue, Question } from "@/lib/db/schema";
import { getPublishedForm } from "./forms";

const { forms, responses, answers } = schema;

export class SubmissionError extends Error {
  constructor(
    message: string,
    public questionId?: string,
  ) {
    super(message);
  }
}

/** Coerces a raw answer to the question's type; returns undefined for an empty answer. */
function parseAnswer(q: Question, raw: unknown): AnswerValue | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  switch (q.type) {
    case "rating": {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 5) throw new SubmissionError("Pick a rating from 1 to 5", q.id);
      return n;
    }
    case "single_choice":
      if (typeof raw !== "string" || !q.options.includes(raw)) throw new SubmissionError("Pick one of the options", q.id);
      return raw;
    case "short_text":
    case "long_text": {
      if (typeof raw !== "string") throw new SubmissionError("Invalid answer", q.id);
      const text = raw.trim().slice(0, q.type === "short_text" ? 300 : 5000);
      return text || undefined;
    }
  }
}

/** Flattens answers into the document that gets embedded and keyword-indexed. */
function toContent(qs: Question[], values: Map<string, AnswerValue>) {
  return qs
    .filter((q) => values.has(q.id))
    .map((q) => `${q.label}: ${q.type === "rating" ? `${values.get(q.id)}/5` : values.get(q.id)}`)
    .join("\n");
}

export async function submitResponse(slug: string, raw: Record<string, unknown>) {
  const form = await getPublishedForm(slug);
  if (!form) throw new SubmissionError("This form isn't accepting responses");

  const values = new Map<string, AnswerValue>();
  for (const q of form.questions) {
    const value = parseAnswer(q, raw[q.id]);
    if (value === undefined) {
      if (q.required) throw new SubmissionError("This question is required", q.id);
      continue;
    }
    values.set(q.id, value);
  }
  if (values.size === 0) throw new SubmissionError("Answer at least one question");

  return db.transaction(async (tx) => {
    const [response] = await tx
      .insert(responses)
      .values({ formId: form.id, content: toContent(form.questions, values) })
      .returning({ id: responses.id });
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
