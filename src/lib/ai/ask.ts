import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getOwnedForm } from "@/lib/data/forms";
import { listResponses } from "@/lib/data/responses";
import { statsDigest } from "@/lib/forms/stats";
import { embedPending } from "./embeddings";
import { embed, generateJSON } from "./gemini";

const CONTEXT_SIZE = 15;

export type Citation = { n: number; responseId: string; submittedAt: string; content: string; quote: string };
export type AnswerPoint = { text: string; cites: number[] };
export type AskResult = { lead: string; points: AnswerPoint[]; citations: Citation[]; searched: number; total: number };

type Row = { id: string; content: string; submitted_at: Date | string };

/** Hybrid retrieval: vector similarity and keyword match, merged by reciprocal rank fusion. */
async function retrieve(formId: string, question: string): Promise<Row[]> {
  const [qvec] = await embed([question], "RETRIEVAL_QUERY");
  const vector = JSON.stringify(qvec);

  const [semantic, keyword] = await Promise.all([
    db.execute<Row>(sql`
      SELECT id, content, submitted_at FROM responses
      WHERE form_id = ${formId} AND embedding IS NOT NULL
      ORDER BY embedding <=> ${vector}::vector
      LIMIT 30`),
    db.execute<Row>(sql`
      SELECT id, content, submitted_at FROM responses
      WHERE form_id = ${formId} AND search @@ websearch_to_tsquery('english', ${question})
      ORDER BY ts_rank(search, websearch_to_tsquery('english', ${question})) DESC
      LIMIT 30`),
  ]);

  const scores = new Map<string, { row: Row; score: number }>();
  for (const list of [semantic.rows, keyword.rows]) {
    list.forEach((row, rank) => {
      const entry = scores.get(row.id) ?? { row, score: 0 };
      entry.score += 1 / (60 + rank);
      scores.set(row.id, entry);
    });
  }
  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, CONTEXT_SIZE)
    .map((e) => e.row);
}

const SYSTEM = `You are an analyst answering questions about responses to an online form.

You get (1) exact statistics computed over ALL responses and (2) a numbered sample of the most relevant individual responses.

Rules:
- Use only this data. Never invent responses, numbers or names.
- For counts, averages, percentages and NPS, use the statistics, not the sample.
- Answer with "lead": the direct answer in one or two sentences, then "points": 0-5 short supporting points. Each point lists in "cites" the numbers of the responses it is based on (empty if it comes from the statistics).
- For each response you cite, add an entry to "citations" with "quote": a short exact substring (copied character for character) of that response that supports the point.
- If the data can't answer the question, say so plainly in "lead" and suggest what to ask instead.
- Be direct and specific. Plain text, no markdown.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    lead: { type: "STRING" },
    points: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { text: { type: "STRING" }, cites: { type: "ARRAY", items: { type: "INTEGER" } } },
        required: ["text", "cites"],
      },
    },
    citations: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, quote: { type: "STRING" } }, required: ["n", "quote"] },
    },
  },
  required: ["lead", "points", "citations"],
};

export async function askResponses(ownerId: string, formId: string, question: string): Promise<AskResult | null> {
  const form = await getOwnedForm(ownerId, formId);
  if (!form) return null;
  const all = await listResponses(ownerId, formId);
  if (all.length === 0) return { lead: "There are no responses yet, so there’s nothing to analyse.", points: [], citations: [], searched: 0, total: 0 };

  await embedPending(formId);

  // Small forms: give the model everything. Larger ones: retrieve the relevant part.
  let rows: Row[];
  if (all.length <= CONTEXT_SIZE) {
    const res = await db.execute<Row>(sql`SELECT id, content, submitted_at FROM responses WHERE form_id = ${formId} ORDER BY submitted_at DESC`);
    rows = res.rows;
  } else {
    rows = await retrieve(formId, question);
  }

  const numbered = rows.map((r, i) => `[${i + 1}] (submitted ${new Date(r.submitted_at).toISOString().slice(0, 10)})\n${r.content}`).join("\n\n");
  const prompt = `Form: "${form.title}"

STATISTICS (all responses)
${statsDigest(form.fields, all)}

RELEVANT RESPONSES (sample of ${rows.length})
${numbered}

QUESTION
${question}`;

  const out = await generateJSON<{ lead: string; points: AnswerPoint[]; citations: { n: number; quote: string }[] }>({ system: SYSTEM, prompt, schema: SCHEMA, temperature: 0.2 });

  // Every cited number must point at a real retrieved response.
  const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= rows.length;
  const points = (out.points ?? []).map((p) => ({ text: p.text, cites: [...new Set((p.cites ?? []).filter(valid))] }));
  const quotes = new Map((out.citations ?? []).filter((c) => valid(c.n)).map((c) => [c.n, c.quote]));
  const citedNumbers = new Set([...points.flatMap((p) => p.cites), ...quotes.keys()]);

  const seen = new Set<number>();
  const citations: Citation[] = [];
  for (const c of [...citedNumbers].map((n) => ({ n, quote: quotes.get(n) ?? "" }))) {
    const row = rows[c.n - 1];
    if (!row || seen.has(c.n)) continue;
    seen.add(c.n);
    // Keep the quote only if it really appears in the response, so highlights never lie.
    const quote = c.quote && row.content.includes(c.quote) ? c.quote : "";
    citations.push({ n: c.n, responseId: row.id, submittedAt: new Date(row.submitted_at).toISOString(), content: row.content, quote });
  }
  return { lead: out.lead ?? "", points, citations: citations.sort((a, b) => a.n - b.n), searched: rows.length, total: all.length };
}
