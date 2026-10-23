import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getOwnedForm } from "@/lib/data/forms";
import { getAggregates } from "@/lib/data/aggregates";
import { statsDigest } from "@/lib/forms/stats";
import { generateJSON } from "./gemini";
import type { Insights, StoredInsights } from "./insights-types";

const MAX_RESPONSES = 400;
const MAX_CHARS = 80_000;

const SYSTEM = `You analyse responses to an online form and report what matters to the form's owner.

Rules:
- Base everything on the data. Use the statistics for numbers.
- "summary": 2-3 sentences, the most important takeaway first.
- "themes": 3-6 recurring topics in the free-text answers, most common first. "share" is your estimate (0-100) of the percentage of responses that touch the theme. "quotes": 1-3 short exact excerpts copied from responses.
- "suggestions": 2-4 concrete actions the owner could take, based on the themes.
- If there's little free text, keep themes few and say what the numbers show.
- Plain, specific language. No filler.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    themes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          detail: { type: "STRING" },
          sentiment: { type: "STRING", enum: ["positive", "negative", "neutral", "mixed"] },
          share: { type: "INTEGER" },
          quotes: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["title", "detail", "sentiment", "share", "quotes"],
      },
    },
    suggestions: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["summary", "themes", "suggestions"],
};

export async function generateInsights(ownerId: string, formId: string): Promise<StoredInsights | null> {
  const form = await getOwnedForm(ownerId, formId);
  if (!form) return null;
  const agg = await getAggregates(formId, form.fields);
  if (agg.total === 0) return null;

  const rows = await db.query.responses.findMany({
    where: eq(schema.responses.formId, formId),
    columns: { content: true },
    orderBy: (r, { desc }) => desc(r.submittedAt),
    limit: MAX_RESPONSES,
  });
  let budget = MAX_CHARS;
  const docs: string[] = [];
  for (const r of rows) {
    const text = r.content.slice(0, 1200);
    if (budget - text.length < 0) break;
    budget -= text.length;
    docs.push(`- ${text.replace(/\n/g, " | ")}`);
  }

  const data = await generateJSON<Insights>({
    system: SYSTEM,
    prompt: `Form: "${form.title}"\n\nSTATISTICS\n${statsDigest(form.fields, agg)}\n\nRESPONSES (${docs.length} of ${agg.total}, newest first)\n${docs.join("\n")}`,
    schema: SCHEMA,
    temperature: 0.3,
  });

  // Only keep quotes that really appear in a response.
  const corpus = rows.map((r) => r.content).join("\n");
  data.themes = (data.themes ?? []).slice(0, 6).map((t) => ({
    ...t,
    share: Math.max(0, Math.min(100, Math.round(t.share))),
    quotes: (t.quotes ?? []).filter((q) => q && corpus.includes(q)).slice(0, 3),
  }));

  const stored: StoredInsights = { generatedAt: new Date().toISOString(), responseCount: agg.total, data };
  await db
    .update(schema.forms)
    .set({ insights: stored })
    .where(and(eq(schema.forms.id, formId), eq(schema.forms.ownerId, ownerId)));
  return stored;
}
