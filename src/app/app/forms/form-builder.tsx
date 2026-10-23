"use client";

import { AlignLeft, ArrowDown, ArrowUp, CircleDot, Eye, Minus, PencilLine, Plus, Star, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { Question } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import type { FormInput, QuestionInput } from "@/lib/validators";
import { PublicForm } from "../../f/[slug]/public-form";
import { saveForm } from "../actions";
import { templates, type Template } from "./templates";

type QuestionType = QuestionInput["type"];
type Draft = QuestionInput & { key: string };

const TYPES: Record<QuestionType, { label: string; hint: string; icon: typeof Star; placeholder: string }> = {
  rating: { label: "Rating", hint: "A score from 1 to 5", icon: Star, placeholder: "e.g. How easy was it to get started?" },
  short_text: { label: "Short answer", hint: "A word or a sentence", icon: Minus, placeholder: "e.g. What’s your role?" },
  long_text: { label: "Long answer", hint: "Open-ended thoughts", icon: AlignLeft, placeholder: "e.g. What could we do better?" },
  single_choice: { label: "Multiple choice", hint: "Pick one from a list", icon: CircleDot, placeholder: "e.g. Which plan are you on?" },
};
const TYPE_ORDER = Object.keys(TYPES) as QuestionType[];

let nextKey = 0;
const key = () => `q${nextKey++}`;

function toDrafts(qs: QuestionInput[]): Draft[] {
  return qs.map((q) => ({ ...q, options: [...q.options], key: key() }));
}

function blank(type: QuestionType): Draft {
  return { key: key(), type, label: "", options: type === "single_choice" ? ["", ""] : [], required: type === "rating" };
}

type ExistingForm = { id: string; title: string; description: string; questions: Question[] };

export function FormBuilder({ form }: { form?: ExistingForm }) {
  const [start, setStart] = useState<FormInput | null>(form ?? null);
  if (!start) return <TemplatePicker onPick={setStart} />;
  return <Editor formId={form?.id ?? null} initial={start} />;
}

function TemplatePicker({ onPick }: { onPick: (t: Template) => void }) {
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/app" className="rounded-sm text-sm text-muted-foreground hover:text-foreground">
        Forms
      </Link>
      <h1 className="mt-1 text-2xl font-semibold">Start a new form</h1>
      <p className="mt-2 text-muted-foreground">Pick a starting point. You can change every question afterwards.</p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {templates.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onPick(t)}
              className="group flex h-full w-full flex-col rounded-lg border bg-card p-5 text-left transition-colors hover:border-foreground/40"
            >
              <span className="flex w-full items-baseline justify-between gap-3">
                <span className="font-semibold">{t.name}</span>
                <span className="text-sm text-muted-foreground">
                  {t.id === "blank" ? "" : `${t.questions.length} questions`}
                </span>
              </span>
              <span className="mt-1 text-sm text-muted-foreground">{t.summary}</span>
              {t.id !== "blank" && (
                <ul className="mt-4 space-y-1.5 border-t pt-4">
                  {t.questions.map((q) => {
                    const Icon = TYPES[q.type].icon;
                    return (
                      <li key={q.label} className="flex items-start gap-2 text-sm">
                        <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                        {q.label}
                      </li>
                    );
                  })}
                </ul>
              )}
              <span className="mt-auto pt-5 text-sm font-medium underline-offset-4 group-hover:underline">
                {t.id === "blank" ? "Start blank" : "Use this template"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Editor({ formId, initial }: { formId: string | null; initial: FormInput }) {
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [questions, setQuestions] = useState<Draft[]>(() => toDrafts(initial.questions));
  const [error, setError] = useState<{ message: string; index?: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<"draft" | "publish" | null>(null);
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const listEnd = useRef<HTMLDivElement>(null);
  const isNew = formId === null;

  const update = (i: number, patch: Partial<Draft>) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const move = (i: number, dir: -1 | 1) =>
    setQuestions((qs) => {
      const next = [...qs];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  function add(type: QuestionType) {
    setQuestions((qs) => [...qs, blank(type)]);
    // Focus the new question's text field once it renders.
    requestAnimationFrame(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>("[data-question-input]");
      inputs[inputs.length - 1]?.focus();
      listEnd.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  function save(publish: boolean) {
    setError(null);
    setAction(publish ? "publish" : "draft");
    const payload = {
      title,
      description,
      questions: questions.map(({ key: _key, ...q }) => ({
        ...q,
        options: q.type === "single_choice" ? q.options.filter((o) => o.trim()) : [],
      })),
    };
    startTransition(async () => {
      const result = await saveForm(formId, payload, publish);
      if (result?.error) {
        const index = result.path?.[0] === "questions" ? Number(result.path[1]) : undefined;
        setError({ message: result.error, index });
        setMobileView("edit");
      }
    });
  }

  const previewForm = {
    title,
    description,
    questions: questions.map((q, position) => ({
      id: q.key,
      formId: "",
      type: q.type,
      label: q.label,
      options: q.options.filter((o) => o.trim()),
      required: q.required,
      position,
    })),
  };

  return (
    <div className="-mx-5 -my-8 sm:-mx-8 md:-mx-12 md:-my-12">
      {/* Top bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-background/95 px-5 py-3 backdrop-blur sm:px-8">
        <div className="min-w-0">
          <Link
            href={isNew ? "/app" : `/app/forms/${formId}`}
            className="rounded-sm text-sm text-muted-foreground hover:text-foreground"
          >
            {isNew ? "Forms" : "Back to responses"}
          </Link>
          <p className="truncate font-semibold">{isNew ? "New form" : "Edit form"}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isNew ? (
            <>
              <Button variant="outline" onClick={() => save(false)} isLoading={pending && action === "draft"} disabled={pending}>
                Save draft
              </Button>
              <Button onClick={() => save(true)} isLoading={pending && action === "publish"} disabled={pending}>
                Publish
              </Button>
            </>
          ) : (
            <Button onClick={() => save(false)} isLoading={pending}>
              Save changes
            </Button>
          )}
        </div>
      </div>

      {/* Edit / preview toggle for narrow screens */}
      <div className="flex gap-1 border-b px-5 py-2 sm:px-8 xl:hidden" role="tablist" aria-label="View">
        {(["edit", "preview"] as const).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={mobileView === v}
            onClick={() => setMobileView(v)}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-muted-foreground aria-selected:bg-accent aria-selected:font-medium aria-selected:text-foreground"
          >
            {v === "edit" ? <PencilLine className="size-4" /> : <Eye className="size-4" />}
            {v === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>

      <div className="xl:grid xl:min-h-[calc(100vh-4.5rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        {/* Editor */}
        <div className={cn("px-5 py-8 sm:px-8 md:px-12", mobileView === "preview" && "hidden xl:block")}>
          <div className="mx-auto max-w-2xl">
            <section aria-labelledby="details-heading">
              <h2 id="details-heading" className="text-lg font-semibold">
                Details
              </h2>
              <div className="mt-4 space-y-5 rounded-lg border bg-card p-5">
                <div className="space-y-1.5">
                  <Label htmlFor="title">Form title</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Onboarding check-in"
                    maxLength={200}
                    aria-invalid={error?.index === undefined && !!error && !title.trim()}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="description">
                    Intro <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Shown above the questions. Tell people why you’re asking and how long it takes."
                    maxLength={2000}
                    rows={3}
                    className="min-h-[88px]"
                  />
                </div>
              </div>
            </section>

            <section className="mt-10" aria-labelledby="questions-heading">
              <div className="flex items-baseline justify-between">
                <h2 id="questions-heading" className="text-lg font-semibold">
                  Questions
                </h2>
                <span className="text-sm text-muted-foreground">{questions.length} total</span>
              </div>

              <ol className="mt-4 space-y-4">
                {questions.map((q, i) => (
                  <QuestionCard
                    key={q.key}
                    q={q}
                    index={i}
                    count={questions.length}
                    invalid={error?.index === i}
                    onChange={(patch) => update(i, patch)}
                    onMove={(dir) => move(i, dir)}
                    onRemove={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                  />
                ))}
              </ol>
              <div ref={listEnd} />

              <div className="mt-6">
                <p className="text-sm font-medium">Add a question</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TYPE_ORDER.map((t) => {
                    const { icon: Icon, label, hint } = TYPES[t];
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => add(t)}
                        className="flex flex-col items-start gap-1 rounded-lg border border-dashed bg-card/60 p-3 text-left transition-colors hover:border-solid hover:border-foreground/40 hover:bg-card"
                      >
                        <span className="flex items-center gap-1.5 text-sm font-medium">
                          <Plus className="size-3.5" aria-hidden />
                          <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                          {label}
                        </span>
                        <span className="text-xs text-muted-foreground">{hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {error && (
              <p role="alert" className="mt-8 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                {error.index !== undefined ? `Question ${error.index + 1}: ` : ""}
                {error.message}
              </p>
            )}
          </div>
        </div>

        {/* Live preview */}
        <aside
          aria-label="Preview"
          className={cn(
            "border-l bg-muted/50 px-5 py-8 sm:px-8 xl:block",
            mobileView === "edit" ? "hidden" : "block border-l-0 xl:border-l",
          )}
        >
          <div className="xl:sticky xl:top-24">
            <p className="text-sm text-muted-foreground">What respondents see</p>
            <div className="mt-3 rounded-lg border bg-background p-6 sm:p-8 xl:max-h-[calc(100vh-10rem)] xl:overflow-y-auto">
              <PublicForm slug="" form={previewForm} preview />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function QuestionCard({
  q,
  index,
  count,
  invalid,
  onChange,
  onMove,
  onRemove,
}: {
  q: Draft;
  index: number;
  count: number;
  invalid: boolean;
  onChange: (patch: Partial<Draft>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { icon: Icon, placeholder } = TYPES[q.type];
  const inputId = `question-${q.key}`;

  return (
    <li className={cn("rounded-lg border bg-card", invalid && "border-destructive")}>
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium tabular-nums text-muted-foreground">Q{index + 1}</span>
          <label className="relative flex items-center">
            <span className="sr-only">Answer type for question {index + 1}</span>
            <Icon className="pointer-events-none absolute left-2 size-3.5 text-muted-foreground" aria-hidden />
            <select
              value={q.type}
              onChange={(e) => {
                const type = e.target.value as QuestionType;
                onChange({ type, options: type === "single_choice" && q.options.length < 2 ? ["", ""] : q.options });
              }}
              className="h-8 appearance-none rounded-md border border-transparent bg-transparent pl-7 pr-7 text-sm font-medium hover:border-input focus-visible:border-foreground"
            >
              {TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {TYPES[t].label}
                </option>
              ))}
            </select>
            <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute right-2 size-3 text-muted-foreground">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </label>
        </div>
        <div className="flex">
          <Button type="button" variant="ghost" size="icon" className="size-8" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move question ${index + 1} up`}>
            <ArrowUp />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-8" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move question ${index + 1} down`}>
            <ArrowDown />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-8 hover:text-destructive" disabled={count === 1} onClick={onRemove} aria-label={`Delete question ${index + 1}`}>
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="space-y-1.5">
          <Label htmlFor={inputId}>Question</Label>
          <Input
            id={inputId}
            data-question-input
            value={q.label}
            onChange={(e) => onChange({ label: e.target.value })}
            placeholder={placeholder}
            maxLength={300}
            aria-invalid={invalid && !q.label.trim()}
          />
        </div>

        {q.type === "single_choice" && <ChoiceEditor options={q.options} onChange={(options) => onChange({ options })} index={index} />}
        {q.type === "rating" && (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex gap-1" aria-hidden>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className="flex size-7 items-center justify-center rounded-md border text-xs tabular-nums">
                  {n}
                </span>
              ))}
            </span>
            From poor to excellent
          </div>
        )}
        {(q.type === "short_text" || q.type === "long_text") && (
          <p className="text-sm text-muted-foreground">
            {q.type === "short_text" ? "One line, up to 300 characters." : "A text box for detailed answers. These work best with Ask."}
          </p>
        )}

        <Switch checked={q.required} onCheckedChange={(required) => onChange({ required })} label="Required" />
      </div>
    </li>
  );
}

function ChoiceEditor({ options, onChange, index }: { options: string[]; onChange: (o: string[]) => void; index: number }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">Choices</legend>
      {options.map((o, j) => (
        <div key={j} className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 shrink-0 rounded-full border border-input" />
          <Input
            aria-label={`Question ${index + 1}, choice ${j + 1}`}
            value={o}
            onChange={(e) => onChange(options.map((x, k) => (k === j ? e.target.value : x)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (j === options.length - 1 && options.length < 20) onChange([...options, ""]);
              }
            }}
            placeholder={`Choice ${j + 1}`}
            maxLength={200}
            className="h-9"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            disabled={options.length <= 2}
            onClick={() => onChange(options.filter((_, k) => k !== j))}
            aria-label={`Remove choice ${j + 1}`}
          >
            <X />
          </Button>
        </div>
      ))}
      {options.length < 20 && (
        <Button type="button" variant="ghost" size="sm" className="ml-4" onClick={() => onChange([...options, ""])}>
          <Plus />
          Add choice
        </Button>
      )}
    </fieldset>
  );
}
