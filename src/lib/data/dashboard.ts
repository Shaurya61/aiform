import "server-only";
import { sql } from "drizzle-orm";
import type { StoredInsights } from "@/lib/ai/insights-types";
import { db } from "@/lib/db";
import { listForms } from "./forms";

const DAYS = 30;
const SPARK_DAYS = 14;

/** UTC day keys (YYYY-MM-DD) for the last `n` days, oldest first. */
function dayKeys(n: number) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return Array.from({ length: n }, (_, i) => new Date(today.getTime() - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

export async function getDashboard(ownerId: string) {
  const [forms, daily, perForm, totals, asks, latest, insight] = await Promise.all([
    listForms(ownerId),
    db.execute<{ day: string; n: number }>(sql`
      SELECT to_char(date_trunc('day', r.submitted_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, count(*)::int AS n
      FROM responses r JOIN forms f ON f.id = r.form_id
      WHERE f.owner_id = ${ownerId} AND r.submitted_at >= now() - make_interval(days => ${DAYS})
      GROUP BY 1`),
    db.execute<{ form_id: string; day: string; n: number }>(sql`
      SELECT r.form_id, to_char(date_trunc('day', r.submitted_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day, count(*)::int AS n
      FROM responses r JOIN forms f ON f.id = r.form_id
      WHERE f.owner_id = ${ownerId} AND r.submitted_at >= now() - make_interval(days => ${SPARK_DAYS})
      GROUP BY 1, 2`),
    db.execute<{ all_time: number; this_week: number; last_week: number }>(sql`
      SELECT count(*)::int AS all_time,
             count(*) FILTER (WHERE r.submitted_at >= now() - interval '7 days')::int AS this_week,
             count(*) FILTER (WHERE r.submitted_at >= now() - interval '14 days' AND r.submitted_at < now() - interval '7 days')::int AS last_week
      FROM responses r JOIN forms f ON f.id = r.form_id
      WHERE f.owner_id = ${ownerId}`),
    db.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM ask_history WHERE user_id = ${ownerId}`),
    db.execute<{ id: string; form_id: string; form_title: string; content: string; submitted_at: string }>(sql`
      SELECT r.id, r.form_id, f.title AS form_title, r.content, r.submitted_at
      FROM responses r JOIN forms f ON f.id = r.form_id
      WHERE f.owner_id = ${ownerId}
      ORDER BY r.submitted_at DESC
      LIMIT 6`),
    db.execute<{ id: string; title: string; insights: StoredInsights }>(sql`
      SELECT id, title, insights FROM forms
      WHERE owner_id = ${ownerId} AND insights IS NOT NULL
      ORDER BY insights->>'generatedAt' DESC
      LIMIT 1`),
  ]);

  const days = dayKeys(DAYS);
  const byDay = new Map(daily.rows.map((r) => [r.day, r.n]));
  const sparkDays = dayKeys(SPARK_DAYS);
  const spark = new Map<string, number[]>();
  for (const f of forms) spark.set(f.id, sparkDays.map(() => 0));
  for (const r of perForm.rows) {
    const i = sparkDays.indexOf(r.day);
    const arr = spark.get(r.form_id);
    if (arr && i >= 0) arr[i] = r.n;
  }

  const t = totals.rows[0] ?? { all_time: 0, this_week: 0, last_week: 0 };
  return {
    forms: forms.map((f) => ({ ...f, spark: spark.get(f.id) ?? [] })),
    activity: days.map((d) => ({ day: d, count: byDay.get(d) ?? 0 })),
    totals: { allTime: t.all_time, thisWeek: t.this_week, lastWeek: t.last_week, asks: asks.rows[0]?.n ?? 0 },
    latest: latest.rows.map((r) => ({ ...r, submitted_at: new Date(r.submitted_at).toISOString() })),
    insight: insight.rows[0] ?? null,
  };
}
