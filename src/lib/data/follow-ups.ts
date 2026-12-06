import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { FOLLOW_UP_MAX_LENGTH, type FollowUp } from "@/lib/forms/follow-ups";

const { responses, responseThemes } = schema;

const target = (formId: string, responseId: string) => and(eq(responses.id, responseId), eq(responses.formId, formId));

export async function getFollowUpState(formId: string, responseId: string) {
  const row = await db.query.responses.findFirst({
    where: target(formId, responseId),
    columns: { followUps: true },
    with: { answers: { columns: { questionId: true, value: true } } },
  });
  return row ?? null;
}

/** Stores a newly asked question. Returns false if another request got there first. */
export async function addFollowUp(formId: string, responseId: string, index: number, question: string) {
  const entry: FollowUp[] = [{ question, answer: null }];
  const updated = await db
    .update(responses)
    .set({ followUps: sql`${responses.followUps} || ${JSON.stringify(entry)}::jsonb` })
    .where(and(target(formId, responseId), sql`jsonb_array_length(${responses.followUps}) = ${index}`))
    .returning({ id: responses.id });
  return updated.length > 0;
}

/**
 * Saves the answer to follow-up number `index`. Safe to retry: an answered one is
 * left alone. The response's text changed, so it's queued for embedding and theme
 * tagging again.
 */
export async function answerFollowUp(formId: string, responseId: string, index: number, raw: string) {
  const answer = raw.trim().slice(0, FOLLOW_UP_MAX_LENGTH);
  if (!answer) return;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ followUps: responses.followUps, content: responses.content })
      .from(responses)
      .where(target(formId, responseId))
      .for("update");
    const entry = row?.followUps[index];
    if (!entry || entry.answer) return;
    await tx
      .update(responses)
      .set({
        followUps: row.followUps.map((f, i) => (i === index ? { ...f, answer } : f)),
        content: `${row.content}\n${entry.question}: ${answer}`,
        embedding: null,
        embedStatus: "pending",
        taggedAt: null,
      })
      .where(target(formId, responseId));
    await tx.delete(responseThemes).where(eq(responseThemes.responseId, responseId));
  });
}
