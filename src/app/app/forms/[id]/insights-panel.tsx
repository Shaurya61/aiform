"use client";

import Link from "next/link";
import { RefreshCw, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { RelativeTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import type { Insight, Sentiment, StoredInsights, ThemeReport, ThemeStat } from "@/lib/ai/insights-types";
import { cn } from "@/lib/utils";
import { finishInsightsAction, startInsightsAction, tagInsightsAction, type InsightsProgress } from "../../actions";

const SENTIMENT: Record<Sentiment, { label: string; dot: string }> = {
  positive: { label: "Positive", dot: "bg-emerald-600" },
  negative: { label: "Negative", dot: "bg-red-600" },
  mixed: { label: "Mixed", dot: "bg-amber-500" },
  neutral: { label: "Neutral", dot: "bg-muted-foreground" },
};

// Below this many responses in a week, percentages swing too much to compare.
const MIN_WEEK = 5;
// Smaller week-to-week moves, in percentage points, are noise.
const MIN_CHANGE = 5;

export function InsightsPanel({ formId, insights, report }: { formId: string; insights: StoredInsights | null; report: ThemeReport }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(rebuild: boolean) {
    setError(null);
    setBusy("Finding themes…");
    try {
      let progress: InsightsProgress | { error: string } = await startInsightsAction(formId, rebuild);
      while (!("error" in progress) && progress.tagged < progress.total) {
        const done: number = progress.tagged;
        setBusy(`Sorting responses: ${done.toLocaleString()} of ${progress.total.toLocaleString()}`);
        progress = await tagInsightsAction(formId);
        if (!("error" in progress) && progress.tagged <= done) break; // no headway; the next update picks it up
      }
      if ("error" in progress) return setError(progress.error);
      setBusy("Writing the summary…");
      const res = await finishInsightsAction(formId);
      if ("error" in res) setError(res.error);
    } catch {
      setError("Something went wrong. What’s been sorted so far is saved; try again to continue.");
    } finally {
      setBusy(null);
    }
  }

  const status = (
    <>
      <p role="status" className={busy ? "mt-3 text-sm text-muted-foreground" : "sr-only"}>
        {busy}
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );

  if (!insights && report.themes.length === 0) {
    return (
      <div className="mt-10 max-w-lg">
        <Sparkles className="size-6" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold">See what your {report.total.toLocaleString()} responses are saying</h2>
        <p className="mt-2 text-muted-foreground">
          AI reads every response and sorts it into themes, so you can see how many people mention each one, how they feel, and what to do next.
        </p>
        <Button className="mt-6" size="lg" onClick={() => run(false)} isLoading={Boolean(busy)}>
          Generate insights
        </Button>
        {status}
      </div>
    );
  }

  const live = report.themes.length > 0;
  const untagged = report.total - report.tagged;
  const based = live ? report.tagged : (insights?.responseCount ?? 0);
  const waiting = live ? untagged : report.total - based;
  const unmatchedShare = report.tagged ? Math.round((report.unmatched / report.tagged) * 100) : 0;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Based on {based.toLocaleString()} {based === 1 ? "response" : "responses"}
          {insights && (
            <>
              , updated <RelativeTime date={insights.generatedAt} />
            </>
          )}
          {waiting > 0 && (
            <span className="ml-2 rounded-sm bg-highlight px-1.5 py-0.5 font-medium text-highlight-foreground">{waiting.toLocaleString()} not included yet</span>
          )}
        </p>
        <Button variant="outline" size="sm" onClick={() => run(false)} isLoading={Boolean(busy)}>
          {!busy && <RefreshCw />}
          {busy ? "Updating…" : "Update"}
        </Button>
      </div>
      {status}

      {insights && <p className="mt-6 max-w-[60ch] text-xl font-medium leading-relaxed">{insights.data.summary}</p>}

      <section className="mt-10" aria-labelledby="themes-heading">
        <h2 id="themes-heading" className="text-lg font-semibold">
          Themes
        </h2>
        <ol className="mt-4 space-y-3">
          {live
            ? report.themes.filter((t) => t.count > 0).map((t) => <ThemeCard key={t.id} theme={t} formId={formId} trend={untagged === 0 ? trendOf(t, report) : null} />)
            : insights?.data.themes.map((t) => <ThemeCard key={t.title} theme={t} formId={formId} trend={null} />)}
        </ol>
        {live && (
          <p className="mt-4 text-sm text-muted-foreground">
            {report.unmatched > 0 && `${report.unmatched.toLocaleString()} ${report.unmatched === 1 ? "response doesn’t" : "responses don’t"} fit any theme (${unmatchedShare}%). `}
            Topics changed?{" "}
            <button type="button" onClick={() => run(true)} disabled={Boolean(busy)} className="rounded-sm underline underline-offset-4 hover:text-foreground disabled:opacity-60">
              Find new themes
            </button>{" "}
            and re-sort every response.
          </p>
        )}
      </section>

      {insights && insights.data.suggestions.length > 0 && (
        <section className="mt-10" aria-labelledby="next-heading">
          <h2 id="next-heading" className="text-lg font-semibold">
            Suggested next steps
          </h2>
          <ul className="mt-4 space-y-2">
            {insights.data.suggestions.map((s) => (
              <li key={s} className="flex gap-3 rounded-lg border bg-card px-4 py-3">
                <span aria-hidden>→</span>
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type Trend = { text: string; direction: "up" | "down" | "flat" };

/** This week against last week: as a share of responses, so a busy week alone isn't a trend. */
function trendOf(t: ThemeStat, report: ThemeReport): Trend | null {
  if (t.thisWeek === 0 && t.lastWeek === 0) return null;
  if (report.thisWeek < MIN_WEEK || report.lastWeek < MIN_WEEK) return { text: `${t.thisWeek} this week, ${t.lastWeek} last week`, direction: "flat" };
  const now = Math.round((t.thisWeek / report.thisWeek) * 100);
  const before = Math.round((t.lastWeek / report.lastWeek) * 100);
  if (Math.abs(now - before) < MIN_CHANGE) return { text: `${now}% of this week’s responses, about the same as last week (${before}%)`, direction: "flat" };
  return { text: `${now}% of this week’s responses, ${now > before ? "up" : "down"} from ${before}%`, direction: now > before ? "up" : "down" };
}

function ThemeCard({ theme: t, formId, trend }: { theme: Insight & { id?: string }; formId: string; trend: Trend | null }) {
  const Arrow = trend?.direction === "up" ? TrendingUp : trend?.direction === "down" ? TrendingDown : null;
  return (
    <li className="rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-semibold">{t.title}</h3>
        <span className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2 rounded-full", SENTIMENT[t.sentiment].dot)} />
            {SENTIMENT[t.sentiment].label}
          </span>
          {t.id && t.count !== undefined ? (
            <Link
              href={`/app/forms/${formId}?tab=responses&theme=${t.id}`}
              className="rounded-sm tabular-nums underline underline-offset-4 hover:text-foreground"
              aria-label={`See the ${t.count} responses about ${t.title}`}
            >
              {t.count.toLocaleString()} {t.count === 1 ? "response" : "responses"} ({t.share}%)
            </Link>
          ) : (
            <span className="tabular-nums">~{t.share}% of responses</span>
          )}
        </span>
      </div>
      <span className="mt-3 block h-1.5 rounded-full bg-muted" aria-hidden>
        <span className="block h-full rounded-full bg-foreground" style={{ width: `${t.share}%` }} />
      </span>
      {trend && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          {Arrow && <Arrow className="size-3.5" aria-hidden />}
          {trend.text}
        </p>
      )}
      <p className="mt-3 text-muted-foreground">{t.detail}</p>
      {t.quotes.length > 0 && (
        <ul className="mt-4 space-y-2 border-l-2 pl-4">
          {t.quotes.map((q) => (
            <li key={q} className="voice">
              “{q}”
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
