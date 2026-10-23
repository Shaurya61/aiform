"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { RefreshCw, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Insight, StoredInsights } from "@/lib/ai/insights-types";
import { cn } from "@/lib/utils";
import { refreshInsightsAction } from "../../actions";

const SENTIMENT: Record<Insight["sentiment"], { label: string; dot: string }> = {
  positive: { label: "Positive", dot: "bg-emerald-600" },
  negative: { label: "Negative", dot: "bg-red-600" },
  mixed: { label: "Mixed", dot: "bg-amber-500" },
  neutral: { label: "Neutral", dot: "bg-muted-foreground" },
};

export function InsightsPanel({ formId, insights, total }: { formId: string; insights: StoredInsights | null; total: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const refresh = () =>
    startTransition(async () => {
      setError(null);
      const res = await refreshInsightsAction(formId);
      if ("error" in res) setError(res.error);
    });

  if (!insights) {
    return (
      <div className="mt-10 max-w-lg">
        <Sparkles className="size-6" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold">See what your {total} responses are saying</h2>
        <p className="mt-2 text-muted-foreground">
          AI reads every response and pulls out the recurring themes, how people feel about them, and what to do next.
        </p>
        <Button className="mt-6" size="lg" onClick={refresh} isLoading={pending}>
          {pending ? "Reading responses…" : "Generate insights"}
        </Button>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }

  const { data } = insights;
  const newSince = total - insights.responseCount;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Based on {insights.responseCount} {insights.responseCount === 1 ? "response" : "responses"}, updated{" "}
          {formatDistanceToNowStrict(new Date(insights.generatedAt), { addSuffix: true })}
          {newSince > 0 && <span className="ml-2 rounded-sm bg-highlight px-1.5 py-0.5 font-medium text-foreground">{newSince} new since</span>}
        </p>
        <Button variant="outline" size="sm" onClick={refresh} isLoading={pending}>
          {!pending && <RefreshCw />}
          {pending ? "Updating…" : "Update"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="mt-6 max-w-[60ch] text-xl font-medium leading-relaxed">{data.summary}</p>

      <section className="mt-10" aria-labelledby="themes-heading">
        <h2 id="themes-heading" className="text-lg font-semibold">
          Themes
        </h2>
        <ol className="mt-4 space-y-3">
          {data.themes.map((t) => (
            <li key={t.title} className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="font-semibold">{t.title}</h3>
                <span className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden className={cn("size-2 rounded-full", SENTIMENT[t.sentiment].dot)} />
                    {SENTIMENT[t.sentiment].label}
                  </span>
                  <span className="tabular-nums">~{t.share}% of responses</span>
                </span>
              </div>
              <span className="mt-3 block h-1.5 rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-foreground" style={{ width: `${t.share}%` }} />
              </span>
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
          ))}
        </ol>
      </section>

      {data.suggestions.length > 0 && (
        <section className="mt-10" aria-labelledby="next-heading">
          <h2 id="next-heading" className="text-lg font-semibold">
            Suggested next steps
          </h2>
          <ul className="mt-4 space-y-2">
            {data.suggestions.map((s) => (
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
