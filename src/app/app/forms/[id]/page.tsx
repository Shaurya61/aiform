import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/data/forms";
import { listAsks } from "@/lib/data/ask-history";
import { getAggregates, npsFrom, numericStats, type FieldAggregate } from "@/lib/data/aggregates";
import { countResponses, listResponsesPage, PAGE_SIZE, type ResponseRow } from "@/lib/data/responses";
import { getThemeReport, getThemeTitle } from "@/lib/data/themes";
import { FIELD_ICONS } from "@/components/field-icons";
import { answerToText, isInput, type AnswerValue, type Field } from "@/lib/forms/fields";
import { answeredFollowUps } from "@/lib/forms/follow-ups";
import { publicFormUrl } from "@/lib/site";
import { isUuid } from "@/lib/utils";
import { StatusLabel } from "../../status-label";
import { AskPanel } from "./ask-panel";
import { DeleteFormButton, PublishControls } from "./controls";
import { InsightsPanel } from "./insights-panel";

export const metadata: Metadata = { title: "Responses" };

// Insights actions wait on the AI.
export const maxDuration = 60;

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "responses", label: "Responses" },
  { id: "ask", label: "Ask AI" },
  { id: "insights", label: "Insights" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default async function FormPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { tab?: string; page?: string; q?: string; theme?: string };
}) {
  const tab: TabId = TABS.some((t) => t.id === searchParams.tab) ? (searchParams.tab as TabId) : "summary";
  const user = await requireUser();
  const form = isUuid(params.id) ? await getOwnedForm(user.id, params.id) : null;
  if (!form) notFound();
  const total = await countResponses(form.id);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href="/app" className="rounded-sm text-sm text-muted-foreground hover:text-foreground">
            Forms
          </Link>
          <h1 className="mt-1 truncate text-2xl font-semibold">{form.title}</h1>
          <StatusLabel published={form.published} className="mt-1" />
        </div>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline">
            <Link href={`/app/forms/${form.id}/edit`}>Edit</Link>
          </Button>
          {total > 0 && (
            <Button asChild variant="outline">
              <a href={`/app/forms/${form.id}/export`} download>
                Export CSV
              </a>
            </Button>
          )}
        </div>
      </div>

      <PublishControls formId={form.id} published={form.published} url={publicFormUrl(form.slug)} />

      <nav aria-label="Form sections" className="mt-8 flex gap-6 overflow-x-auto border-b [scrollbar-width:none]">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "summary" ? `/app/forms/${form.id}` : `/app/forms/${form.id}?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className="-mb-px flex shrink-0 items-center gap-1.5 border-b-2 border-transparent py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
          >
            {(t.id === "ask" || t.id === "insights") && <Sparkles className="size-3.5" aria-hidden />}
            {t.label}
            {t.id === "responses" && <span className="text-muted-foreground">{total.toLocaleString()}</span>}
          </Link>
        ))}
      </nav>

      {total === 0 ? (
        <div className="mt-14 max-w-md">
          <h2 className="text-lg font-semibold">No responses yet</h2>
          <p className="mt-2 text-muted-foreground">
            {form.published
              ? "Share the link above. Responses appear here as soon as they’re submitted, and AI analysis unlocks with them."
              : "Publish the form to get a link you can share."}
          </p>
        </div>
      ) : tab === "summary" ? (
        <Summary fields={form.fields} formId={form.id} />
      ) : tab === "responses" ? (
        <ResponsesList fields={form.fields} formId={form.id} ownerId={user.id} page={Number(searchParams.page) || 1} q={searchParams.q ?? ""} themeId={searchParams.theme && isUuid(searchParams.theme) ? searchParams.theme : undefined} />
      ) : tab === "ask" ? (
        <AskPanel
          formId={form.id}
          total={total}
          suggestions={suggestQuestions(form.fields)}
          history={(await listAsks(user.id, form.id)).map((h) => ({ ...h, createdAt: h.createdAt.toISOString() }))}
        />
      ) : (
        <InsightsPanel formId={form.id} insights={form.insights} report={await getThemeReport(form.id)} />
      )}

      <div className="mt-16 border-t pt-6">
        <DeleteFormButton formId={form.id} title={form.title} />
      </div>
    </div>
  );
}

async function Summary({ fields, formId }: { fields: Field[]; formId: string }) {
  const agg = await getAggregates(formId, fields);

  return (
    <section className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="Summary">
      {fields
        .filter((f) => isInput(f.type))
        .map((f) => {
          const a = agg.fields.get(f.id)!;
          const Icon = FIELD_ICONS[f.type];
          return (
            <div key={f.id} className="rounded-xl border bg-card p-5">
              <h3 className="flex items-start gap-2 text-sm font-medium">
                <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">{f.label}</span>
              </h3>
              <p className="mt-0.5 pl-5 text-xs text-muted-foreground">
                {a.answered.toLocaleString()} of {agg.total.toLocaleString()} answered
              </p>
              <div className="mt-4">
                <FieldSummary field={f} agg={a} />
              </div>
            </div>
          );
        })}
    </section>
  );
}

function FieldSummary({ field, agg }: { field: Field; agg: FieldAggregate }) {
  if (agg.answered === 0) return <p className="text-sm text-muted-foreground">No answers yet</p>;

  switch (field.type) {
    case "rating":
    case "scale": {
      const [lo, hi] = field.type === "rating" ? [1, field.settings.max] : [field.settings.min, field.settings.max];
      const stats = numericStats(agg);
      const counts = Array.from({ length: hi - lo + 1 }, (_, i) => ({
        label: String(lo + i),
        count: agg.distribution.find((d) => Number(d.value) === lo + i)?.count ?? 0,
      }));
      const nps = field.type === "scale" && lo === 0 && hi === 10 ? npsFrom(agg) : null;
      return (
        <div>
          <p className="flex items-baseline gap-4">
            <span className="text-3xl font-semibold">
              {stats?.avg.toFixed(1)}
              <span className="ml-1 text-base font-normal text-muted-foreground">avg</span>
            </span>
            {nps !== null && (
              <span className="text-3xl font-semibold">
                {nps > 0 ? `+${nps}` : nps}
                <span className="ml-1 text-base font-normal text-muted-foreground">NPS</span>
              </span>
            )}
          </p>
          <Columns counts={counts} />
        </div>
      );
    }
    case "single_choice":
    case "dropdown":
    case "yes_no": {
      const opts = field.type === "yes_no" ? ["Yes", "No"] : field.settings.options;
      return <Bars rows={opts.map((o) => ({ label: o, count: agg.distribution.find((d) => d.value === o)?.count ?? 0 }))} total={agg.answered} />;
    }
    case "multi_choice":
      return <Bars rows={field.settings.options.map((o) => ({ label: o, count: agg.picks.find((d) => d.value === o)?.count ?? 0 }))} total={agg.answered} />;
    case "ranking": {
      const rows = [...agg.rankAverages].sort((a, b) => a.avg - b.avg);
      return (
        <ol className="space-y-1.5 text-sm">
          {rows.map((r, i) => (
            <li key={r.value} className="flex justify-between gap-4">
              <span>
                <span className="mr-2 font-semibold tabular-nums">{i + 1}</span>
                {r.value}
              </span>
              <span className="text-muted-foreground">avg position {r.avg.toFixed(1)}</span>
            </li>
          ))}
        </ol>
      );
    }
    case "number": {
      const stats = numericStats(agg)!;
      return (
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {[
            ["Average", Number(stats.avg.toFixed(2))],
            ["Lowest", stats.min],
            ["Highest", stats.max],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      );
    }
    default:
      return (
        <ul className="space-y-2">
          {agg.samples.map((v, i) => (
            <li key={i} className={field.type === "long_text" ? "voice line-clamp-2" : "truncate text-sm"}>
              {v}
            </li>
          ))}
          {agg.answered > agg.samples.length && (
            <li className="text-xs text-muted-foreground">Latest {agg.samples.length} of {agg.answered.toLocaleString()} answers</li>
          )}
        </ul>
      );
  }
}

async function ResponsesList({ fields, formId, ownerId, page, q, themeId }: { fields: Field[]; formId: string; ownerId: string; page: number; q: string; themeId?: string }) {
  // A theme that has since been replaced is ignored.
  const theme = themeId ? await getThemeTitle(formId, themeId) : null;
  const activeTheme = theme ? themeId : undefined;
  const result = await listResponsesPage(ownerId, formId, { page, q, themeId: activeTheme });
  const href = (p: number) => {
    const params = new URLSearchParams({ tab: "responses" });
    if (q) params.set("q", q);
    if (activeTheme) params.set("theme", activeTheme);
    if (p > 1) params.set("page", String(p));
    return `/app/forms/${formId}?${params}`;
  };
  const from = result.total === 0 ? 0 : (result.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(result.page * PAGE_SIZE, result.total);

  return (
    <div className="mt-6">
      <form action={`/app/forms/${formId}`} className="flex gap-2" role="search">
        <input type="hidden" name="tab" value="responses" />
        {activeTheme && <input type="hidden" name="theme" value={activeTheme} />}
        <label htmlFor="q" className="sr-only">
          Search responses
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search responses, e.g. pricing or “calendar sync”"
          className="h-10 min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-base placeholder:text-muted-foreground/70 hover:border-foreground/30 focus-visible:border-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
        {q && (
          <Button asChild variant="ghost">
            <Link href={`/app/forms/${formId}?tab=responses${activeTheme ? `&theme=${activeTheme}` : ""}`}>Clear</Link>
          </Button>
        )}
      </form>

      {theme && (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span>
            Theme: <span className="font-semibold">{theme}</span>
          </span>
          <Link href={`/app/forms/${formId}?tab=responses${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="rounded-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Show all responses
          </Link>
        </p>
      )}

      <p className="mt-4 text-sm text-muted-foreground">
        {result.total === 0
          ? q
            ? `No responses match “${q}”.`
            : theme
              ? "No responses on this theme."
              : "No responses yet."
          : `Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${result.total.toLocaleString()}${q ? ` matching “${q}”` : ""}`}
      </p>

      <ol className="mt-2 divide-y border-y">
        {result.rows.map((r) => (
          <ResponseItem key={r.id} fields={fields} response={r} />
        ))}
      </ol>

      {result.pages > 1 && <Pagination page={result.page} pages={result.pages} href={href} />}
    </div>
  );
}

function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  // First, last, and a window around the current page.
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const item = "flex h-9 min-w-9 items-center justify-center rounded-md px-3 text-sm tabular-nums";
  return (
    <nav aria-label="Pages" className="mt-6 flex flex-wrap items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} className={`${item} border bg-card hover:border-foreground/30`}>
          Newer
        </Link>
      ) : (
        <span className={`${item} border text-muted-foreground opacity-50`} aria-disabled>
          Newer
        </span>
      )}
      <ol className="flex items-center gap-1">
        {nums.map((n, i) => (
          <li key={n} className="flex items-center gap-1">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-muted-foreground">…</span>}
            <Link
              href={href(n)}
              aria-current={n === page ? "page" : undefined}
              className={`${item} ${n === page ? "bg-foreground font-medium text-background" : "hover:bg-accent"}`}
            >
              {n}
            </Link>
          </li>
        ))}
      </ol>
      {page < pages ? (
        <Link href={href(page + 1)} className={`${item} border bg-card hover:border-foreground/30`}>
          Older
        </Link>
      ) : (
        <span className={`${item} border text-muted-foreground opacity-50`} aria-disabled>
          Older
        </span>
      )}
    </nav>
  );
}

function Columns({ counts }: { counts: { label: string; count: number }[] }) {
  const max = Math.max(1, ...counts.map((c) => c.count));
  return (
    <div className="mt-4 flex items-end gap-1" aria-label="Distribution">
      {counts.map((c) => (
        <div key={c.label} className="flex flex-1 flex-col items-center gap-1" title={`${c.label}: ${c.count.toLocaleString()}`}>
          {/* Fixed-height track so the bar's percentage height has something to resolve against. */}
          <div className="flex h-16 w-full items-end">
            <div className="w-full rounded-sm bg-foreground" style={{ height: `${(c.count / max) * 100}%`, minHeight: c.count ? 3 : 0 }} />
          </div>
          <span className="text-[10px] text-muted-foreground">{c.label}</span>
        </div>
      ))}
    </div>
  );
}

function Bars({ rows, total }: { rows: { label: string; count: number }[]; total: number }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const pct = total ? Math.round((r.count / total) * 100) : 0;
        return (
          <li key={r.label} className="text-sm">
            <div className="flex justify-between gap-4">
              <span className="truncate">{r.label}</span>
              <span className="text-muted-foreground">
                {r.count.toLocaleString()} ({pct}%)
              </span>
            </div>
            <span className="mt-1 block h-1.5 rounded-full bg-muted">
              <span className="block h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ResponseItem({ fields, response }: { fields: Field[]; response: ResponseRow }) {
  const byField = new Map<string, AnswerValue>(response.answers.map((a) => [a.questionId, a.value]));
  return (
    <li className="py-6">
      <LocalTime date={response.submittedAt} className="text-sm text-muted-foreground" />
      <dl className="mt-3 space-y-4">
        {fields
          .filter((f) => byField.has(f.id))
          .map((f) => {
            const v = byField.get(f.id)!;
            return (
              <div key={f.id}>
                <dt className="text-sm text-muted-foreground">{f.label}</dt>
                <dd className="mt-0.5 max-w-[68ch]">
                  {f.type === "long_text" ? (
                    <p className="voice whitespace-pre-line">{String(v)}</p>
                  ) : f.type === "rating" || f.type === "scale" ? (
                    <span className="font-medium tabular-nums">{answerToText(f, v)}</span>
                  ) : f.type === "multi_choice" ? (
                    <span className="flex flex-wrap gap-1.5">
                      {(v as string[]).map((x) => (
                        <span key={x} className="rounded-md bg-muted px-2 py-0.5 text-sm">
                          {x}
                        </span>
                      ))}
                    </span>
                  ) : f.type === "url" ? (
                    <a href={String(v)} target="_blank" rel="noreferrer nofollow" className="break-all underline underline-offset-4">
                      {String(v)}
                    </a>
                  ) : f.type === "email" ? (
                    <a href={`mailto:${v}`} className="underline underline-offset-4">
                      {String(v)}
                    </a>
                  ) : (
                    <span>{answerToText(f, v)}</span>
                  )}
                </dd>
              </div>
            );
          })}
        {answeredFollowUps(response.followUps).map((f) => (
          <div key={f.question} className="border-l-2 pl-4">
            <dt className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-label="AI follow-up" />
              {f.question}
            </dt>
            <dd className="mt-0.5 max-w-[68ch]">
              <p className="voice whitespace-pre-line">{f.answer}</p>
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/** Starter questions tailored to the form's fields. */
function suggestQuestions(fields: Field[]): string[] {
  const out: string[] = [];
  const text = fields.find((f) => f.type === "long_text");
  const score = fields.find((f) => f.type === "rating" || f.type === "scale");
  const choice = fields.find((f) => f.type === "single_choice" || f.type === "multi_choice" || f.type === "dropdown");
  // Strip a trailing "?" so labels read naturally inside the suggestion.
  const name = (f: Field) => `“${f.label.replace(/[?？]\s*$/, "")}”`;
  if (text) out.push(`What are the most common themes in ${name(text)}?`);
  if (score) out.push(`What do people with a low score on ${name(score)} have in common?`);
  if (choice) out.push(`How do answers differ by ${name(choice)}?`);
  out.push("What should we act on first?");
  return out.slice(0, 4);
}
