import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { Sentiment, ThemeReport } from "@/lib/ai/insights-types";
import { db, schema } from "@/lib/db";

const { themes } = schema;

/** Callers of everything here must have checked that the form belongs to the user. */

export async function listThemes(formId: string) {
  return db.query.themes.findMany({ where: eq(themes.formId, formId), orderBy: (t, { asc }) => asc(t.position) });
}

export async function getThemeTitle(formId: string, themeId: string) {
  const row = await db.query.themes.findFirst({ where: and(eq(themes.id, themeId), eq(themes.formId, formId)), columns: { title: true } });
  return row?.title ?? null;
}

export async function tagProgress(formId: string) {
  const res = await db.execute<{ total: number; tagged: number }>(
    sql`SELECT count(*)::int AS total, count(tagged_at)::int AS tagged FROM responses WHERE form_id = ${formId}`,
  );
  return res.rows[0] ?? { total: 0, tagged: 0 };
}

/** Swaps in a new set of themes and marks every response as needing to be sorted again. */
export async function replaceThemes(formId: string, list: { title: string; detail: string }[]) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM forms WHERE id = ${formId} FOR UPDATE`);
    await tx.delete(themes).where(eq(themes.formId, formId));
    await tx.execute(sql`UPDATE responses SET tagged_at = NULL WHERE form_id = ${formId} AND tagged_at IS NOT NULL`);
    await tx.insert(themes).values(list.map((t, position) => ({ ...t, formId, position })));
  });
}

type Tag = { themeId: string; sentiment: "positive" | "negative" | "neutral"; quote: string };

/**
 * Saves the themes found in a batch of responses. Skips responses whose text changed
 * while the AI was reading; returns false if the theme set itself was replaced.
 */
export async function saveTags(formId: string, themeIds: string[], batch: { id: string; content: string; tags: Tag[] }[]) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM forms WHERE id = ${formId} FOR UPDATE`);
    const current = await tx.select({ id: themes.id }).from(themes).where(eq(themes.formId, formId));
    if (current.length !== themeIds.length || !current.every((t) => themeIds.includes(t.id))) return false;

    const rows = sql.join(batch.map((r) => sql`(${r.id}::uuid, md5(${r.content}))`), sql`, `);
    const marked = await tx.execute<{ id: string }>(sql`
      UPDATE responses AS r SET tagged_at = now()
      FROM (VALUES ${rows}) AS v(id, hash)
      WHERE r.id = v.id AND r.form_id = ${formId} AND r.tagged_at IS NULL AND md5(r.content) = v.hash
      RETURNING r.id`);
    const saved = new Set(marked.rows.map((r) => r.id));
    const tags = batch.filter((r) => saved.has(r.id)).flatMap((r) => r.tags.map((t) => ({ ...t, responseId: r.id })));
    if (tags.length) await tx.insert(schema.responseThemes).values(tags).onConflictDoNothing();
    return true;
  });
}

function overall(positive: number, negative: number, count: number): Sentiment {
  if (!count) return "neutral";
  const [p, n] = [positive / count, negative / count];
  if (p >= 0.25 && n >= 0.25) return "mixed";
  if (p >= 0.5) return "positive";
  if (n >= 0.5) return "negative";
  return "neutral";
}

export async function getThemeReport(formId: string): Promise<ThemeReport> {
  const recent = sql`r.submitted_at >= now() - interval '7 days'`;
  const before = sql`r.submitted_at >= now() - interval '14 days' AND r.submitted_at < now() - interval '7 days'`;
  const [totals, counts, quotes] = await Promise.all([
    db.execute<{ total: number; tagged: number; unmatched: number; this_week: number; last_week: number }>(sql`
      SELECT count(*)::int AS total, count(r.tagged_at)::int AS tagged,
             count(*) FILTER (WHERE r.tagged_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM response_themes x WHERE x.response_id = r.id))::int AS unmatched,
             count(*) FILTER (WHERE ${recent})::int AS this_week,
             count(*) FILTER (WHERE ${before})::int AS last_week
      FROM responses r WHERE r.form_id = ${formId}`),
    db.execute<{ id: string; title: string; detail: string; n: number; positive: number; negative: number; this_week: number; last_week: number }>(sql`
      SELECT t.id, t.title, t.detail, count(r.id)::int AS n,
             count(*) FILTER (WHERE rt.sentiment = 'positive')::int AS positive,
             count(*) FILTER (WHERE rt.sentiment = 'negative')::int AS negative,
             count(*) FILTER (WHERE ${recent})::int AS this_week,
             count(*) FILTER (WHERE ${before})::int AS last_week
      FROM themes t
      LEFT JOIN response_themes rt ON rt.theme_id = t.id
      LEFT JOIN responses r ON r.id = rt.response_id
      WHERE t.form_id = ${formId}
      GROUP BY t.id
      ORDER BY n DESC, t.position`),
    db.execute<{ theme_id: string; quote: string }>(sql`
      SELECT theme_id, quote FROM (
        SELECT rt.theme_id, rt.quote, row_number() OVER (PARTITION BY rt.theme_id ORDER BY r.submitted_at DESC) AS rn
        FROM response_themes rt
        JOIN themes t ON t.id = rt.theme_id
        JOIN responses r ON r.id = rt.response_id
        WHERE t.form_id = ${formId} AND rt.quote <> ''
      ) latest WHERE rn <= 3 ORDER BY rn`),
  ]);
  const t = totals.rows[0] ?? { total: 0, tagged: 0, unmatched: 0, this_week: 0, last_week: 0 };
  return {
    total: t.total,
    tagged: t.tagged,
    unmatched: t.unmatched,
    thisWeek: t.this_week,
    lastWeek: t.last_week,
    themes: counts.rows.map((c) => ({
      id: c.id,
      title: c.title,
      detail: c.detail,
      count: c.n,
      share: t.tagged ? Math.round((c.n / t.tagged) * 100) : 0,
      sentiment: overall(c.positive, c.negative, c.n),
      quotes: [...new Set(quotes.rows.filter((q) => q.theme_id === c.id).map((q) => q.quote))],
      thisWeek: c.this_week,
      lastWeek: c.last_week,
    })),
  };
}
