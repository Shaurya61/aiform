"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Question } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

type Props = {
  slug: string;
  form: { title: string; description: string; questions: Question[] };
  /** Builder preview: fully interactive, but never submits. */
  preview?: boolean;
};

export function PublicForm({ slug, form, preview }: Props) {
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [error, setError] = useState<{ message: string; questionId?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  const set = (id: string, value: string | number) => setAnswers((a) => ({ ...a, [id]: value }));

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (preview) {
      setError({ message: "This is a preview. Responses aren’t sent." });
      return;
    }
    setPending(true);
    const website = new FormData(e.currentTarget).get("website");
    try {
      const res = await fetch(`/api/f/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, website }),
      });
      if (res.ok) {
        setDone(true);
        window.scrollTo({ top: 0 });
        return;
      }
      const body = await res.json().catch(() => ({}));
      setError({ message: body.message ?? "Couldn’t send your response. Try again.", questionId: body.questionId });
      if (body.questionId) document.getElementById(`q-${body.questionId}`)?.scrollIntoView({ block: "center" });
    } catch {
      setError({ message: "Couldn’t reach the server. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div role="status">
        <h1 className="text-2xl font-semibold">Thanks, your response was sent.</h1>
        <p className="mt-3 text-muted-foreground">You can close this page.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h1 className={cn("text-2xl font-semibold", !form.title && "text-muted-foreground/60")}>
        {form.title || "Your form title"}
      </h1>
      {form.description && <p className="mt-3 whitespace-pre-line text-muted-foreground">{form.description}</p>}

      {/* Honeypot: hidden from people and assistive tech, often filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <ol className="mt-10 space-y-9">
        {form.questions.map((q) => {
          const invalid = error?.questionId === q.id;
          const labelId = `q-${q.id}-label`;
          return (
            <li key={q.id} id={`q-${q.id}`}>
              <fieldset aria-describedby={invalid ? `q-${q.id}-error` : undefined}>
                <legend id={labelId} className="font-medium">
                  {q.label || <span className="text-muted-foreground/60">Your question</span>}
                  {!q.required && <span className="ml-2 text-sm font-normal text-muted-foreground">Optional</span>}
                </legend>
                <div className="mt-3">
                  <Field q={q} value={answers[q.id]} onChange={(v) => set(q.id, v)} invalid={invalid} labelId={labelId} />
                </div>
                {invalid && (
                  <p id={`q-${q.id}-error`} className="mt-2 text-sm text-destructive">
                    {error.message}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {error && !error.questionId && (
        <p role="alert" className="mt-8 text-sm text-destructive">
          {error.message}
        </p>
      )}

      <Button type="submit" size="lg" className="mt-10 w-full sm:w-auto" isLoading={pending}>
        Send response
      </Button>
    </form>
  );
}

function Field({
  q,
  value,
  onChange,
  invalid,
  labelId,
}: {
  q: Question;
  value: string | number | undefined;
  onChange: (v: string | number) => void;
  invalid: boolean;
  labelId: string;
}) {
  switch (q.type) {
    case "rating":
      return (
        <div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-2">
          <div className="grid grid-cols-5 gap-2 sm:max-w-sm">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className={cn(
                  "flex h-11 cursor-pointer items-center justify-center rounded-md border bg-card text-base font-medium tabular-nums transition-colors hover:border-foreground/40",
                  "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                  value === n && "border-foreground bg-foreground text-background hover:border-foreground",
                  invalid && value !== n && "border-destructive",
                )}
              >
                <input type="radio" name={q.id} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
                {n}
              </label>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground sm:max-w-sm">
            <span>Poor</span>
            <span>Excellent</span>
          </div>
        </div>
      );
    case "single_choice":
      return (
        <div role="radiogroup" aria-labelledby={labelId} className="space-y-2">
          {q.options.map((o) => (
            <label
              key={o}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-md border bg-card px-4 py-3 transition-colors hover:border-foreground/40",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                value === o && "border-foreground",
                invalid && "border-destructive",
              )}
            >
              <input type="radio" name={q.id} value={o} checked={value === o} onChange={() => onChange(o)} className="size-4 accent-foreground" />
              {o}
            </label>
          ))}
        </div>
      );
    case "short_text":
      return (
        <Input
          aria-labelledby={labelId}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          maxLength={300}
          aria-invalid={invalid}
        />
      );
    case "long_text":
      return (
        <Textarea
          aria-labelledby={labelId}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          maxLength={5000}
          rows={5}
          aria-invalid={invalid}
          className="voice"
        />
      );
  }
}
