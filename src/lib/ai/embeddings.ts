import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { embed } from "./gemini";

const { responses } = schema;

/**
 * Embeds responses that don't have a vector yet. Called right after a submission
 * and again before answering a question, so a failed or skipped embed is retried.
 */
export async function embedPending(formId: string, limit = 200) {
  const pending = await db
    .select({ id: responses.id, content: responses.content })
    .from(responses)
    .where(and(eq(responses.formId, formId), inArray(responses.embedStatus, ["pending", "failed"])))
    .limit(limit);
  const withText = pending.filter((r) => r.content.trim());
  if (withText.length === 0) return 0;

  try {
    const vectors = await embed(
      withText.map((r) => r.content),
      "RETRIEVAL_DOCUMENT",
    );
    // One statement for the whole batch. Skips a response whose text changed meanwhile (a follow-up answer).
    const values = sql.join(
      withText.map((r, i) => sql`(${r.id}::uuid, ${JSON.stringify(vectors[i])}::vector, md5(${r.content}))`),
      sql`, `,
    );
    await db.execute(sql`
      UPDATE responses AS r SET embedding = v.embedding, embed_status = 'done'
      FROM (VALUES ${values}) AS v(id, embedding, hash)
      WHERE r.id = v.id AND md5(r.content) = v.hash
    `);
    return withText.length;
  } catch (error) {
    console.error("Embedding failed", error);
    await db
      .update(responses)
      .set({ embedStatus: "failed" })
      .where(inArray(responses.id, withText.map((r) => r.id)));
    return 0;
  }
}
