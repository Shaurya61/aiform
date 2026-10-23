import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { AskResult } from "@/lib/ai/ask-types";
import { db, schema } from "@/lib/db";

const { askHistory, forms } = schema;

export async function saveAsk(userId: string, formId: string, question: string, result: AskResult) {
  const [row] = await db.insert(askHistory).values({ userId, formId, question, result }).returning({ id: askHistory.id, createdAt: askHistory.createdAt });
  return row;
}

/** Newest first. Scoped to forms the user owns. */
export async function listAsks(ownerId: string, formId: string, limit = 30) {
  return db
    .select({ id: askHistory.id, question: askHistory.question, result: askHistory.result, createdAt: askHistory.createdAt })
    .from(askHistory)
    .innerJoin(forms, eq(forms.id, askHistory.formId))
    .where(and(eq(askHistory.formId, formId), eq(forms.ownerId, ownerId)))
    .orderBy(desc(askHistory.createdAt))
    .limit(limit);
}

export async function deleteAsk(ownerId: string, id: string) {
  await db.delete(askHistory).where(and(eq(askHistory.id, id), eq(askHistory.userId, ownerId)));
}
