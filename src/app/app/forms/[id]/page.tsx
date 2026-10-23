import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/data/forms";
import { listAsks } from "@/lib/data/ask-history";
import { listResponses } from "@/lib/data/responses";
import { FIELD_ICONS } from "@/components/field-icons";
import { answerToText, isInput, type AnswerValue, type Field } from "@/lib/forms/fields";
import { publicFormUrl } from "@/lib/site";
import { isUuid } from "@/lib/utils";
import { StatusLabel } from "../../status-label";
import { AskPanel } from "./ask-panel";
import { DeleteFormButton, PublishControls } from "./controls";
import { InsightsPanel } from "./insights-panel";

export const metadata: Metadata = { title: "Responses" };

type Responses = Awaited<ReturnType<typeof listResponses>>;

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "responses", label: "Responses" },
  { id: "ask", label: "Ask AI" },
  { id: "insights", label: "Insights" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default async function FormPage({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  const tab: TabId = TABS.some((t) => t.id === searchParams.tab) ? (searchParams.tab as TabId) : "summary";
  const user = await requireUser();
  const form = isUuid(params.id) ? await getOwnedForm(user.id, params.id) : null;
  if (!form) notFound();
  const responses = await listResponses(user.id, form.id);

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
          {responses.length > 0 && (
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
            {t.id === "responses" && <span className="tabular-nums text-muted-foreground">{responses.length}</span>}
          </Link>
        ))}
      </nav>

      {responses.length === 0 ? (
        <div className="mt-14 max-w-md">
          <h2 className="text-lg font-semibold">No responses yet</h2>
          <p className="mt-2 text-muted-foreground">
            {form.published
              ? "Share the link above. Responses appear here as soon as they’re submitted, and AI analysis unlocks with them."
              : "Publish the form to get a link you can share."}
          </p>
        </div>
      ) : tab === "summary" ? (
        <Summary fields={form.fields} responses={responses} />
      ) : tab === "responses" ? (
        <ol className="mt-4 divide-y border-b">
          {responses.map((r) => (
            <ResponseItem key={r.id} fields={form.fields} response={r} />
          ))}
        </ol>
      ) : tab === "ask" ? (
        <AskPanel
          formId={form.id}
          total={responses.length}
          suggestions={suggestQuestions(form.fields)}
          history={(await listAsks(user.id, form.id)).map((h) => ({ ...h, createdAt: h.createdAt.toISOString() }))}
        />
      ) : (
        <InsightsPanel formId={form.id} insights={form.insights} total={responses.length} />
      )}

      <div className="mt-16 border-t pt-6">
        <DeleteFormButton formId={form.id} title={form.title} />
      </div>
    </div>
  );
}

function Summary({ fields, responses }: { fields: Field[]; responses: Responses }) {
  const valuesFor = (f: Field) => responses.flatMap((r) => r.answers.filter((a) => a.questionId === f.id).map((a) => a.value));
  const summarized = fields.filter((f) => isInput(f.type));

  return (
    <section className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="Summary">
      {summarized.map((f) => {
        const values = valuesFor(f);
        const Icon = FIELD_ICONS[f.type];
        return (
          <div key={f.id} className="rounded-xl border bg-card p-5">
            <h3 className="flex items-start gap-2 text-sm font-medium">
              <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">{f.label}</span>
            </h3>
            <p className="mt-0.5 pl-5 text-xs text-muted-foreground">
              {values.length} of {responses.length} answered
            </p>
            <div className="mt-4">
              <FieldSummary field={f} values={values} />
            </div>
          </div>
        );
      })}
    </section>
  );
}

function FieldSummary({ field, values }: { field: Field; values: AnswerValue[] }) {
  if (values.length === 0) return <p className="text-sm text-muted-foreground">No answers yet</p>;

  switch (field.type) {
    case "rating":
    case "scale": {
      const [lo, hi] = field.type === "rating" ? [1, field.settings.max] : [field.settings.min, field.settings.max];
      const nums = values as number[];
      const counts = Array.from({ length: hi - lo + 1 }, (_, i) => ({ label: String(lo + i), count: nums.filter((v) => v === lo + i).length }));
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      const nps =
        field.type === "scale" && lo === 0 && hi === 10
          ? Math.round(((nums.filter((v) => v >= 9).length - nums.filter((v) => v <= 6).length) / nums.length) * 100)
          : null;
      return (
        <div>
          <p className="flex items-baseline gap-4">
            <span className="text-3xl font-semibold">
              {avg.toFixed(1)}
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
    case "yes_no":
    case "multi_choice": {
      const opts = field.type === "yes_no" ? ["Yes", "No"] : field.settings.options;
      const flat = values.flatMap((v) => (Array.isArray(v) ? v : [String(v)]));
      return <Bars rows={opts.map((o) => ({ label: o, count: flat.filter((v) => v === o).length }))} total={values.length} />;
    }
    case "ranking": {
      // Lower average position = ranked higher.
      const rows = field.settings.options
        .map((o) => {
          const positions = (values as string[][]).map((v) => v.indexOf(o) + 1).filter((p) => p > 0);
          return { label: o, avg: positions.reduce((a, b) => a + b, 0) / (positions.length || 1) };
        })
        .sort((a, b) => a.avg - b.avg);
      return (
        <ol className="space-y-1.5 text-sm">
          {rows.map((r, i) => (
            <li key={r.label} className="flex justify-between gap-4">
              <span>
                <span className="mr-2 font-semibold tabular-nums">{i + 1}</span>
                {r.label}
              </span>
              <span className="tabular-nums text-muted-foreground">avg position {r.avg.toFixed(1)}</span>
            </li>
          ))}
        </ol>
      );
    }
    case "number": {
      const nums = values as number[];
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      return (
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {[
            ["Average", Number(avg.toFixed(2))],
            ["Lowest", Math.min(...nums)],
            ["Highest", Math.max(...nums)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      );
    }
    default: {
      const latest = values.slice(0, 3);
      return (
        <ul className="space-y-2">
          {latest.map((v, i) => (
            <li key={i} className={field.type === "long_text" ? "voice line-clamp-2" : "truncate text-sm"}>
              {String(v)}
            </li>
          ))}
          {values.length > latest.length && <li className="text-xs text-muted-foreground">+{values.length - latest.length} more below</li>}
        </ul>
      );
    }
  }
}

function Columns({ counts }: { counts: { label: string; count: number }[] }) {
  const max = Math.max(1, ...counts.map((c) => c.count));
  return (
    <div className="mt-4 flex h-20 items-end gap-1" aria-label="Distribution">
      {counts.map((c) => (
        <div key={c.label} className="flex flex-1 flex-col items-center gap-1" title={`${c.label}: ${c.count}`}>
          <div className="flex w-full flex-1 items-end">
            <div className="w-full rounded-sm bg-foreground" style={{ height: `${(c.count / max) * 100}%`, minHeight: c.count ? 3 : 0 }} />
          </div>
          <span className="text-[10px] tabular-nums text-muted-foreground">{c.label}</span>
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
              <span className="tabular-nums text-muted-foreground">
                {r.count} ({pct}%)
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

function ResponseItem({ fields, response }: { fields: Field[]; response: Responses[number] }) {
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
