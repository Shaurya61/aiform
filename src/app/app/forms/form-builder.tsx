"use client";

import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Question } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import type { QuestionInput } from "@/lib/validators";
import { saveForm } from "../actions";

type QuestionType = QuestionInput["type"];
type Draft = QuestionInput & { key: string };

const TYPES: { value: QuestionType; label: string }[] = [
  { value: "rating", label: "Rating" },
  { value: "short_text", label: "Short answer" },
  { value: "long_text", label: "Long answer" },
  { value: "single_choice", label: "Multiple choice" },
];

const PLACEHOLDER: Record<QuestionType, string> = {
  rating: "How would you rate your experience?",
  short_text: "What’s your role?",
  long_text: "What could we do better?",
  single_choice: "Which plan are you on?",
};

let nextKey = 0;
const key = () => `q${nextKey++}`;

function blank(type: QuestionType): Draft {
  return { key: key(), type, label: "", options: type === "single_choice" ? ["", ""] : [], required: type === "rating" };
}

export function FormBuilder({
  form,
}: {
  form?: { id: string; title: string; description: string; questions: Question[] };
}) {
  const [title, setTitle] = useState(form?.title ?? "");
  const [description, setDescription] = useState(form?.description ?? "");
  const [questions, setQuestions] = useState<Draft[]>(
    form?.questions.map((q) => ({ key: key(), id: q.id, type: q.type, label: q.label, options: q.options, required: q.required })) ?? [
      blank("rating"),
      blank("long_text"),
    ],
  );
  const [error, setError] = useState<{ message: string; index?: number } | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (i: number, patch: Partial<Draft>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const move = (i: number, dir: -1 | 1) =>
    setQuestions((qs) => {
      const next = [...qs];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      title,
      description,
      questions: questions.map(({ key: _key, ...q }) => ({
        ...q,
        options: q.type === "single_choice" ? q.options.filter((o) => o.trim()) : [],
      })),
    };
    startTransition(async () => {
      const result = await saveForm(form?.id ?? null, payload);
      if (result?.error) {
        const index = result.path?.[0] === "questions" ? Number(result.path[1]) : undefined;
        setError({ message: result.error, index });
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{form ? "Edit form" : "New form"}</h1>
        <div className="flex gap-2">
          <Button asChild variant="ghost">
            <Link href={form ? `/app/forms/${form.id}` : "/app"}>Cancel</Link>
          </Button>
          <Button type="submit" isLoading={pending}>
            {form ? "Save changes" : "Create form"}
          </Button>
        </div>
      </div>

      <div className="mt-10 space-y-3">
        <label htmlFor="title" className="sr-only">
          Form title
        </label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled form"
          required
          maxLength={200}
          className="w-full rounded-sm bg-transparent text-2xl font-semibold placeholder:text-muted-foreground/50 focus-visible:ring-offset-4"
        />
        <label htmlFor="description" className="sr-only">
          Description
        </label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add a short note respondents see at the top (optional)"
          maxLength={2000}
          className="min-h-[64px] resize-none border-transparent bg-transparent px-0 hover:border-transparent focus-visible:border-transparent"
        />
      </div>

      <ol className="mt-8 space-y-4">
        {questions.map((q, i) => {
          const invalid = error?.index === i;
          return (
            <li
              key={q.key}
              className={cn("rounded-lg border bg-card p-5", invalid && "border-destructive")}
              aria-label={`Question ${i + 1}`}
            >
              <div className="flex items-start gap-3">
                <span className="pt-2.5 text-sm font-medium tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1 space-y-3">
                  <Input
                    aria-label={`Question ${i + 1}`}
                    value={q.label}
                    onChange={(e) => update(i, { label: e.target.value })}
                    placeholder={PLACEHOLDER[q.type]}
                    maxLength={300}
                    aria-invalid={invalid && !q.label.trim()}
                  />

                  {q.type === "single_choice" && (
                    <ChoiceEditor options={q.options} onChange={(options) => update(i, { options })} index={i} />
                  )}
                  {q.type === "rating" && <p className="text-sm text-muted-foreground">Respondents pick 1 to 5.</p>}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="sr-only">Answer type</span>
                      <select
                        value={q.type}
                        onChange={(e) => {
                          const type = e.target.value as QuestionType;
                          update(i, { type, options: type === "single_choice" && q.options.length < 2 ? ["", ""] : q.options });
                        }}
                        className="h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground hover:border-foreground/30"
                      >
                        {TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={q.required}
                        onChange={(e) => update(i, { required: e.target.checked })}
                        className="size-4 rounded-sm accent-foreground"
                      />
                      Required
                    </label>
                    <div className="ml-auto flex">
                      <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                        <ArrowUp />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={i === questions.length - 1}
                        onClick={() => move(i, 1)}
                        aria-label="Move down"
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={questions.length === 1}
                        onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                        aria-label="Remove question"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted-foreground">Add</span>
        {TYPES.map((t) => (
          <Button key={t.value} type="button" variant="outline" size="sm" onClick={() => setQuestions((qs) => [...qs, blank(t.value)])}>
            <Plus />
            {t.label}
          </Button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-6 text-sm text-destructive">
          {error.index !== undefined ? `Question ${error.index + 1}: ` : ""}
          {error.message}
        </p>
      )}
    </form>
  );
}

function ChoiceEditor({ options, onChange, index }: { options: string[]; onChange: (o: string[]) => void; index: number }) {
  return (
    <div className="space-y-2">
      {options.map((o, j) => (
        <div key={j} className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-input" />
          <Input
            aria-label={`Question ${index + 1}, choice ${j + 1}`}
            value={o}
            onChange={(e) => onChange(options.map((x, k) => (k === j ? e.target.value : x)))}
            placeholder={`Choice ${j + 1}`}
            maxLength={200}
            className="h-9"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={options.length <= 2}
            onClick={() => onChange(options.filter((_, k) => k !== j))}
            aria-label={`Remove choice ${j + 1}`}
          >
            <X />
          </Button>
        </div>
      ))}
      {options.length < 20 && (
        <Button type="button" variant="ghost" size="sm" className="ml-5" onClick={() => onChange([...options, ""])}>
          <Plus />
          Add choice
        </Button>
      )}
    </div>
  );
}
