import { ArrowDownRight, ArrowUpRight, Check, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RelativeTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getDashboard } from "@/lib/data/dashboard";
import { FREE_PLAN } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { StatusLabel } from "./status-label";

export const metadata: Metadata = { title: "Home" };

type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

export default async function HomePage() {
  const user = await requireUser();
  const data = await getDashboard(user.id);
  const first = (user.name ?? "").trim().split(/\s+/)[0] ?? "";
  const firstName = first.charAt(0).toUpperCase() + first.slice(1);
  const live = data.forms.filter((f) => f.published).length;
  const atLimit = data.forms.length >= FREE_PLAN.maxForms;

  const steps = [
    { done: data.forms.length > 0, label: "Create a form", href: "/app/forms/new" },
    { done: live > 0, label: "Publish it and share the link", href: data.forms[0] ? `/app/forms/${data.forms[0].id}` : "/app/forms/new" },
    { done: data.totals.allTime > 0, label: "Collect your first response", href: data.forms[0] ? `/app/forms/${data.forms[0].id}` : "/app/forms/new" },
    {
      done: data.totals.asks > 0,
      label: "Ask Sayso a question about your responses",
      href: data.forms[0] ? `/app/forms/${data.forms[0].id}?tab=ask` : "/app/forms/new",
    },
  ];
  const onboarding = steps.some((s) => !s.done);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h1>
          <p className="mt-1 text-muted-foreground">
            {data.totals.thisWeek > 0
              ? `${data.totals.thisWeek.toLocaleString()} new ${data.totals.thisWeek === 1 ? "response" : "responses"} this week. Here’s what’s happening.`
              : "Here’s what’s happening across your forms."}
          </p>
        </div>
        {!atLimit && (
          <Button asChild variant="outline">
            <Link href="/app/forms/new#ai">
              <Sparkles />
              Create with AI
            </Link>
          </Button>
        )}
      </header>

      <Stats data={data} live={live} />

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Activity activity={data.activity} />
        {onboarding ? <Checklist steps={steps} /> : <LatestInsight insight={data.insight} firstForm={data.forms[0]?.id} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <FormsTable forms={data.forms} atLimit={atLimit} />
        <LatestResponses latest={data.latest} />
      </div>
    </div>
  );
}

function Stats({ data, live }: { data: Dashboard; live: number }) {
  const { thisWeek, lastWeek, allTime, asks } = data.totals;
  const delta = lastWeek === 0 ? null : Math.round(((thisWeek - lastWeek) / lastWeek) * 100);

  const items = [
    {
      label: "Responses this week",
      value: thisWeek.toLocaleString(),
      note:
        delta === null ? (
          <span>{thisWeek > 0 ? "First week of responses" : "No responses yet"}</span>
        ) : (
          <span className={cn("inline-flex items-center gap-0.5", delta >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400")}>
            {delta >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(delta)}% vs last week
          </span>
        ),
    },
    { label: "All-time responses", value: allTime.toLocaleString(), note: <span>Across {data.forms.length} forms</span> },
    { label: "Live forms", value: String(live), note: <span>{data.forms.length - live} in draft</span> },
    { label: "Questions asked", value: asks.toLocaleString(), note: <span>To Sayso’s AI analyst</span> },
  ];

  return (
    <section aria-label="Overview" className="mt-8 grid grid-cols-2 overflow-hidden rounded-xl border bg-card lg:grid-cols-4">
      {items.map((s, i) => (
        <div key={s.label} className={cn("p-5", i % 2 === 1 && "border-l", i >= 2 && "border-t lg:border-t-0", i === 2 && "lg:border-l")}>
          <p className="text-sm text-muted-foreground">{s.label}</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight">{s.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>
        </div>
      ))}
    </section>
  );
}

function Activity({ activity }: { activity: Dashboard["activity"] }) {
  const max = Math.max(1, ...activity.map((a) => a.count));
  const total = activity.reduce((s, a) => s + a.count, 0);
  const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });

  return (
    <section aria-labelledby="activity-heading" className="rounded-xl border bg-card p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="activity-heading" className="font-semibold">
          Responses, last 30 days
        </h2>
        <span className="text-sm text-muted-foreground">{total.toLocaleString()} total</span>
      </div>
      {total === 0 ? (
        <div className="mt-4 flex h-40 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
          Responses will chart here once your forms start collecting them.
        </div>
      ) : (
        <>
          <div className="mt-5 flex h-40 items-end gap-[3px]" role="img" aria-label={`${total} responses over the last 30 days`}>
            {activity.map((a) => (
              <div key={a.day} className="group relative flex h-full flex-1 items-end" title={`${fmt(a.day)}: ${a.count}`}>
                <div
                  className={cn("w-full rounded-t-[3px] transition-colors", a.count ? "bg-foreground group-hover:bg-foreground/70" : "bg-muted")}
                  style={{ height: a.count ? `${Math.max(4, (a.count / max) * 100)}%` : "3px" }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>{fmt(activity[0].day)}</span>
            <span>Today</span>
          </div>
        </>
      )}
    </section>
  );
}

function Checklist({ steps }: { steps: { done: boolean; label: string; href: string }[] }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <section aria-labelledby="start-heading" className="rounded-xl border bg-card p-5">
      <div className="flex items-baseline justify-between">
        <h2 id="start-heading" className="font-semibold">
          Getting started
        </h2>
        <span className="text-sm text-muted-foreground">
          {done} of {steps.length}
        </span>
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-muted">
        <div className="h-full rounded-full bg-foreground" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-1">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link
              href={s.href}
              className={cn("flex items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors hover:bg-accent", s.done && "text-muted-foreground")}
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold",
                  s.done ? "border-foreground bg-foreground text-background" : "border-input",
                )}
              >
                {s.done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn(s.done && "line-through decoration-muted-foreground/50")}>{s.label}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LatestInsight({ insight, firstForm }: { insight: Dashboard["insight"]; firstForm?: string }) {
  if (!insight) {
    return (
      <section className="flex flex-col rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-4" aria-hidden />
          Insights
        </h2>
        <p className="mt-2 flex-1 text-sm text-muted-foreground">
          Let Sayso read your responses and pull out themes, sentiment and next steps.
        </p>
        {firstForm && (
          <Button asChild variant="outline" className="mt-4 self-start">
            <Link href={`/app/forms/${firstForm}?tab=insights`}>Generate insights</Link>
          </Button>
        )}
      </section>
    );
  }
  const top = insight.insights.data.themes.slice(0, 3);
  return (
    <section aria-labelledby="insight-heading" className="flex flex-col rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="insight-heading" className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-4" aria-hidden />
          Latest insight
        </h2>
        <RelativeTime date={insight.insights.generatedAt} className="text-xs text-muted-foreground" />
      </div>
      <p className="mt-1 truncate text-xs text-muted-foreground">{insight.title}</p>
      <p className="mt-3 line-clamp-4 text-sm leading-relaxed">{insight.insights.data.summary}</p>
      {top.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {top.map((t) => (
            <li key={t.title} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{t.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{t.count === undefined && "~"}
                {t.share}%</span>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/app/forms/${insight.id}?tab=insights`} className="mt-auto pt-4 text-sm font-medium underline-offset-4 hover:underline">
        See all insights
      </Link>
    </section>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 72;
  const h = 22;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const points = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(" ");
  const any = values.some((v) => v > 0);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className={any ? "text-foreground" : "text-muted-foreground/40"}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function FormsTable({ forms, atLimit }: { forms: Dashboard["forms"]; atLimit: boolean }) {
  return (
    <section aria-labelledby="forms-heading" className="self-start rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-4 border-b px-5 py-4">
        <div>
          <h2 id="forms-heading" className="font-semibold">
            Your forms
          </h2>
          <p className="text-xs text-muted-foreground">
            {forms.length} of {FREE_PLAN.maxForms} used on the {FREE_PLAN.name.toLowerCase()}
          </p>
        </div>
        {atLimit ? (
          <span className="text-sm text-muted-foreground">Limit reached</span>
        ) : (
          <Button asChild size="sm">
            <Link href="/app/forms/new">New form</Link>
          </Button>
        )}
      </div>
      {forms.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="font-medium">No forms yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Describe what you want to learn and Sayso drafts the form for you.</p>
          <Button asChild className="mt-4">
            <Link href="/app/forms/new#ai">
              <Sparkles />
              Create with AI
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="divide-y">
          {forms.map((f) => (
            <li key={f.id}>
              <Link href={`/app/forms/${f.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-accent/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{f.title}</p>
                  <p className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                    <StatusLabel published={f.published} className="text-xs" />
                    <span>
                      {f.responseCount.toLocaleString()} {f.responseCount === 1 ? "response" : "responses"}
                    </span>
                    {f.lastResponseAt && (
                      <span className="hidden sm:inline">
                        Last <RelativeTime date={f.lastResponseAt} />
                      </span>
                    )}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  <Sparkline values={f.spark} />
                  <p className="text-[10px] text-muted-foreground">14 days</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The most substantial answer in a response: what a person reading the feed wants to see. */
function headline(content: string) {
  const lines = content.split("\n").map((l) => {
    const at = l.indexOf(": ");
    return at > 0 ? { label: l.slice(0, at), value: l.slice(at + 2) } : { label: "", value: l };
  });
  return lines.sort((a, b) => b.value.length - a.value.length)[0] ?? { label: "", value: "" };
}

function LatestResponses({ latest }: { latest: Dashboard["latest"] }) {
  return (
    <section aria-labelledby="latest-heading" className="self-start rounded-xl border bg-card">
      <h2 id="latest-heading" className="border-b px-5 py-4 font-semibold">
        Latest responses
      </h2>
      {latest.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">New responses from all your forms appear here.</p>
      ) : (
        <ul className="divide-y">
          {latest.map((r) => {
            const h = headline(r.content);
            return (
              <li key={r.id}>
                <Link href={`/app/forms/${r.form_id}?tab=responses`} className="block px-5 py-3.5 transition-colors hover:bg-accent/60">
                  <p className="voice line-clamp-2 text-[0.95rem]">“{h.value}”</p>
                  <p className="mt-1.5 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span className="truncate">{r.form_title}</span>
                    <RelativeTime date={r.submitted_at} className="shrink-0" />
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
