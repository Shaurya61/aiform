import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/data/forms";
import { listResponses } from "@/lib/data/responses";
import type { AnswerValue, Question } from "@/lib/db/schema";
import { publicFormUrl } from "@/lib/site";
import { isUuid } from "@/lib/utils";
import { StatusLabel } from "../../status-label";
import { DeleteFormButton, PublishControls } from "./controls";

export const metadata: Metadata = { title: "Responses" };

type Responses = Awaited<ReturnType<typeof listResponses>>;

export default async function FormPage({ params }: { params: { id: string } }) {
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

      {responses.length === 0 ? (
        <div className="mt-14 max-w-md">
          <h2 className="text-lg font-semibold">No responses yet</h2>
          <p className="mt-2 text-muted-foreground">
            {form.published
              ? "Share the link above. Responses appear here as soon as they’re submitted."
              : "Publish the form to get a link you can share."}
          </p>
        </div>
      ) : (
        <>
          <Summary questions={form.questions} responses={responses} />
          <section className="mt-14" aria-labelledby="responses-heading">
            <h2 id="responses-heading" className="text-lg font-semibold">
              {responses.length} {responses.length === 1 ? "response" : "responses"}
            </h2>
            <ol className="mt-4 divide-y border-y">
              {responses.map((r) => (
                <ResponseItem key={r.id} questions={form.questions} response={r} />
              ))}
            </ol>
          </section>
        </>
      )}

      <div className="mt-16 border-t pt-6">
        <DeleteFormButton formId={form.id} title={form.title} />
      </div>
    </div>
  );
}

function Summary({ questions, responses }: { questions: Question[]; responses: Responses }) {
  const valuesFor = (q: Question) =>
    responses.flatMap((r) => r.answers.filter((a) => a.questionId === q.id).map((a) => a.value));
  const summarized = questions.filter((q) => q.type === "rating" || q.type === "single_choice");
  if (summarized.length === 0) return null;

  return (
    <section className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2" aria-label="Summary">
      {summarized.map((q) => {
        const values = valuesFor(q);
        return (
          <div key={q.id}>
            <h3 className="text-sm text-muted-foreground">{q.label}</h3>
            {q.type === "rating" ? <RatingSummary values={values as number[]} /> : <ChoiceSummary q={q} values={values as string[]} />}
          </div>
        );
      })}
    </section>
  );
}

function RatingSummary({ values }: { values: number[] }) {
  if (values.length === 0) return <p className="mt-2 text-muted-foreground">No ratings yet</p>;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const counts = [5, 4, 3, 2, 1].map((n) => ({ n, c: values.filter((v) => v === n).length }));
  const max = Math.max(...counts.map((x) => x.c));
  return (
    <div className="mt-2 flex items-end gap-6">
      <p className="text-3xl font-semibold">
        {avg.toFixed(1)}
        <span className="ml-1 text-base font-normal text-muted-foreground">of 5</span>
      </p>
      <ul className="flex-1 space-y-1" aria-label="Rating distribution">
        {counts.map(({ n, c }) => (
          <li key={n} className="grid grid-cols-[0.75rem_1fr_1.5rem] items-center gap-2 text-xs text-muted-foreground">
            <span>{n}</span>
            <span className="h-1.5 rounded-full bg-muted">
              <span className="block h-full rounded-full bg-foreground" style={{ width: max ? `${(c / max) * 100}%` : 0 }} />
            </span>
            <span className="text-right tabular-nums">{c}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChoiceSummary({ q, values }: { q: Question; values: string[] }) {
  const total = values.length;
  return (
    <ul className="mt-3 space-y-2">
      {q.options.map((o) => {
        const c = values.filter((v) => v === o).length;
        const pct = total ? Math.round((c / total) * 100) : 0;
        return (
          <li key={o} className="text-sm">
            <div className="flex justify-between gap-4">
              <span className="truncate">{o}</span>
              <span className="tabular-nums text-muted-foreground">{pct}%</span>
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

function ResponseItem({ questions, response }: { questions: Question[]; response: Responses[number] }) {
  const byQuestion = new Map<string, AnswerValue>(response.answers.map((a) => [a.questionId, a.value]));
  return (
    <li className="py-6">
      <LocalTime date={response.submittedAt} className="text-sm text-muted-foreground" />
      <dl className="mt-3 space-y-4">
        {questions
          .filter((q) => byQuestion.has(q.id))
          .map((q) => {
            const v = byQuestion.get(q.id)!;
            return (
              <div key={q.id}>
                <dt className="text-sm text-muted-foreground">{q.label}</dt>
                <dd className="mt-0.5 max-w-[68ch]">
                  {q.type === "rating" ? (
                    <span className="flex items-center gap-2">
                      <span className="flex gap-0.5" aria-hidden>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span key={n} className={n <= Number(v) ? "h-2 w-4 rounded-sm bg-foreground" : "h-2 w-4 rounded-sm bg-muted"} />
                        ))}
                      </span>
                      <span className="text-sm tabular-nums">{v} of 5</span>
                    </span>
                  ) : q.type === "single_choice" ? (
                    <span>{v}</span>
                  ) : (
                    <p className="voice whitespace-pre-line">{v}</p>
                  )}
                </dd>
              </div>
            );
          })}
      </dl>
    </li>
  );
}
