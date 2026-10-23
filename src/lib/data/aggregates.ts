import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import type { Field } from "@/lib/forms/fields";

/**
 * Per-field aggregates computed in Postgres, so summaries and AI prompts cost
 * the same whether a form has 10 responses or 100,000.
 */
export type FieldAggregate = {
  answered: number;
  /** Scalar answers (rating, scale, number, single choice, dropdown, yes/no): value -> count. */
  distribution: { value: string; count: number }[];
  /** Checkbox answers: option -> times picked. */
  picks: { value: string; count: number }[];
  /** Ranking answers: option -> average position (1 = top). */
  rankAverages: { value: string; avg: number }[];
  /** Latest few free-text answers. */
  samples: string[];
};

export type FormAggregates = { total: number; fields: Map<string, FieldAggregate> };

const SCALAR = ["rating", "scale", "number", "single_choice", "dropdown", "yes_no"];
const TEXT = ["short_text", "long_text", "email", "phone", "url", "date"];

/** Callers must have checked that the form belongs to the user. */
export async function getAggregates(formId: string, fields: Field[]): Promise<FormAggregates> {
  const [total, answered, scalar, picks, ranks, samples] = await Promise.all([
    db.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM responses WHERE form_id = ${formId}`),
    db.execute<{ question_id: string; n: number }>(sql`
      SELECT a.question_id, count(*)::int AS n
      FROM answers a JOIN questions q ON q.id = a.question_id
      WHERE q.form_id = ${formId}
      GROUP BY a.question_id`),
    db.execute<{ question_id: string; value: string; n: number }>(sql`
      SELECT a.question_id, a.value #>> '{}' AS value, count(*)::int AS n
      FROM answers a JOIN questions q ON q.id = a.question_id
      WHERE q.form_id = ${formId} AND q.type IN (${sql.join(SCALAR.map((t) => sql`${t}`), sql`, `)})
      GROUP BY 1, 2`),
    db.execute<{ question_id: string; value: string; n: number }>(sql`
      SELECT a.question_id, e.value, count(*)::int AS n
      FROM answers a JOIN questions q ON q.id = a.question_id
      CROSS JOIN LATERAL jsonb_array_elements_text(a.value) AS e(value)
      WHERE q.form_id = ${formId} AND q.type = 'multi_choice' AND jsonb_typeof(a.value) = 'array'
      GROUP BY 1, 2`),
    db.execute<{ question_id: string; value: string; avg: number }>(sql`
      SELECT a.question_id, e.value, avg(e.pos)::float AS avg
      FROM answers a JOIN questions q ON q.id = a.question_id
      CROSS JOIN LATERAL jsonb_array_elements_text(a.value) WITH ORDINALITY AS e(value, pos)
      WHERE q.form_id = ${formId} AND q.type = 'ranking' AND jsonb_typeof(a.value) = 'array'
      GROUP BY 1, 2`),
    db.execute<{ question_id: string; value: string }>(sql`
      SELECT question_id, value FROM (
        SELECT a.question_id, a.value #>> '{}' AS value,
               row_number() OVER (PARTITION BY a.question_id ORDER BY r.submitted_at DESC) AS rn
        FROM answers a
        JOIN questions q ON q.id = a.question_id
        JOIN responses r ON r.id = a.response_id
        WHERE q.form_id = ${formId} AND q.type IN (${sql.join(TEXT.map((t) => sql`${t}`), sql`, `)})
      ) latest WHERE rn <= 3`),
  ]);

  const map = new Map<string, FieldAggregate>(
    fields.map((f) => [f.id, { answered: 0, distribution: [], picks: [], rankAverages: [], samples: [] }]),
  );
  const get = (id: string) => map.get(id);
  for (const r of answered.rows) if (get(r.question_id)) get(r.question_id)!.answered = r.n;
  for (const r of scalar.rows) get(r.question_id)?.distribution.push({ value: r.value, count: r.n });
  for (const r of picks.rows) get(r.question_id)?.picks.push({ value: r.value, count: r.n });
  for (const r of ranks.rows) get(r.question_id)?.rankAverages.push({ value: r.value, avg: r.avg });
  for (const r of samples.rows) get(r.question_id)?.samples.push(r.value);

  return { total: total.rows[0]?.n ?? 0, fields: map };
}

// ---------------------------------------------------------------------------
// Helpers for numeric distributions

export function numericStats(agg: FieldAggregate) {
  const pairs = agg.distribution.map((d) => ({ v: Number(d.value), c: d.count })).filter((p) => Number.isFinite(p.v));
  const n = pairs.reduce((s, p) => s + p.c, 0);
  if (n === 0) return null;
  const sum = pairs.reduce((s, p) => s + p.v * p.c, 0);
  return {
    n,
    avg: sum / n,
    min: Math.min(...pairs.map((p) => p.v)),
    max: Math.max(...pairs.map((p) => p.v)),
    count: (pred: (v: number) => boolean) => pairs.filter((p) => pred(p.v)).reduce((s, p) => s + p.c, 0),
  };
}

export function npsFrom(agg: FieldAggregate) {
  const s = numericStats(agg);
  if (!s) return null;
  return Math.round(((s.count((v) => v >= 9) - s.count((v) => v <= 6)) / s.n) * 100);
}
