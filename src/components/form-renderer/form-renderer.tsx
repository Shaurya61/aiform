"use client";

import { ArrowDown, ArrowUp, CornerDownLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { themeVars, type FormSettings, type Theme } from "@/lib/forms/design";
import { AnswerError, isInput, parseAnswer, type AnswerValue, type Field } from "@/lib/forms/fields";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { BackgroundImage, BrandBar, Cover } from "./brand-bar";
import { FieldInput } from "./field-input";
import { fetchFollowUp, FollowUpStep, type FollowUpQuestion } from "./follow-up";

export type RenderableForm = {
  title: string;
  description: string;
  fields: Field[];
  theme: Theme;
  settings: FormSettings;
};

type Props = {
  form: RenderableForm;
  slug: string;
  /** Preview never submits; it shows the ending screen instead. */
  mode: "live" | "preview";
  /** Preview only: jump to the page/step showing this field (the one being edited). */
  focusFieldId?: string | null;
};

type Answers = Record<string, AnswerValue | undefined>;
type Errors = Record<string, string>;

function validate(fields: Field[], answers: Answers): Errors {
  const errors: Errors = {};
  for (const f of fields) {
    if (!isInput(f.type)) continue;
    try {
      const v = parseAnswer(f, answers[f.id]);
      if (v === undefined && f.required) errors[f.id] = "This question is required";
    } catch (e) {
      errors[f.id] = e instanceof AnswerError ? e.message : "Invalid answer";
    }
  }
  return errors;
}

/** Splits fields into pages at each section break. */
function toPages(fields: Field[]) {
  const pages: { section?: Field; fields: Field[] }[] = [{ fields: [] }];
  for (const f of fields) {
    if (f.type === "section") pages.push({ section: f, fields: [] });
    else pages[pages.length - 1].fields.push(f);
  }
  return pages.filter((p, i) => i > 0 || p.fields.length > 0 || pages.length === 1);
}

export function FormRenderer({ form, slug, mode, focusFieldId }: Props) {
  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const [followUp, setFollowUp] = useState<{ token: string; question: FollowUpQuestion } | null>(null);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { theme, settings } = form;
  const rootRef = useRef<HTMLDivElement>(null);
  const preview = mode === "preview";

  const setAnswer = useCallback((id: string, v: AnswerValue | undefined) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    setErrors((e) => {
      if (!e[id]) return e;
      const { [id]: _removed, ...rest } = e;
      return rest;
    });
  }, []);

  async function submit(): Promise<string | null> {
    const all = validate(form.fields, answers);
    if (Object.keys(all).length) {
      setErrors(all);
      return Object.keys(all)[0];
    }
    if (mode === "preview") {
      setDone(true);
      return null;
    }
    setPending(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/f/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, website: (document.getElementById("f-website") as HTMLInputElement | null)?.value }),
      });
      if (res.ok) {
        const { followUpToken: token } = await res.json().catch(() => ({}));
        if (token) {
          // Optional extra: if it's slow or fails, go straight to the thank-you screen.
          const question = await fetchFollowUp(slug, token, { timeoutMs: 8000 }).catch(() => null);
          if (question) setFollowUp({ token, question });
        }
        setDone(true);
        return null;
      }
      const body = await res.json().catch(() => ({}));
      if (body.questionId) {
        setErrors({ [body.questionId]: body.message });
        return body.questionId;
      }
      setFormError(body.message ?? "Couldn’t send your response. Try again.");
    } catch {
      setFormError("Couldn’t reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
    return null;
  }

  const restart = () => {
    setAnswers({});
    setErrors({});
    setDone(false);
  };

  return (
    <div
      ref={rootRef}
      // Focusable in preview so clicking it scopes the keyboard shortcuts.
      tabIndex={preview ? -1 : undefined}
      style={themeVars(theme)}
      data-align={theme.align}
      data-container={theme.container}
      data-input={theme.inputStyle}
      data-button-width={theme.buttonWidth}
      className={cn(
        "group/form relative isolate flex flex-col bg-[var(--f-bg)] outline-none font-[family-name:var(--f-font)] text-[var(--f-fg)]",
        mode === "live" ? "min-h-screen" : "min-h-full",
      )}
    >
      <BackgroundImage key={theme.backgroundUrl} theme={theme} />

      {/* Honeypot: hidden from people and assistive tech, often filled by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input id="f-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {done && followUp ? (
        <>
          <BrandBar theme={theme} />
          <div className="flex flex-1 items-center">
            <div
              key={followUp.question.index}
              className={cn(column, card, centered, "px-5 py-14 animate-in fade-in slide-in-from-bottom-3 duration-300 sm:px-8")}
            >
              <FollowUpStep
                slug={slug}
                token={followUp.token}
                question={followUp.question}
                onNext={(question) => setFollowUp(question && { ...followUp, question })}
              />
            </div>
          </div>
        </>
      ) : done ? (
        <Ending settings={settings} preview={mode === "preview"} onRestart={restart} theme={theme} />
      ) : settings.layout === "focus" ? (
        <FocusLayout
          form={form}
          answers={answers}
          errors={errors}
          setAnswer={setAnswer}
          setErrors={setErrors}
          submit={submit}
          pending={pending}
          formError={formError}
          preview={preview}
          rootRef={rootRef}
          focusFieldId={focusFieldId}
        />
      ) : (
        <ClassicLayout
          form={form}
          answers={answers}
          errors={errors}
          setAnswer={setAnswer}
          setErrors={setErrors}
          submit={submit}
          pending={pending}
          formError={formError}
          preview={preview}
          rootRef={rootRef}
          focusFieldId={focusFieldId}
        />
      )}

      {mode === "live" && (
        <footer className="mt-auto py-6 text-center text-xs text-[var(--f-muted)]">
          Made with{" "}
          <a href={site.url} className="rounded-sm font-medium underline underline-offset-4">
            {site.name}
          </a>
        </footer>
      )}
    </div>
  );
}

type LayoutProps = {
  form: RenderableForm;
  answers: Answers;
  errors: Errors;
  setAnswer: (id: string, v: AnswerValue | undefined) => void;
  setErrors: (e: Errors) => void;
  submit: () => Promise<string | null>;
  pending: boolean;
  formError: string | null;
  preview: boolean;
  rootRef: React.RefObject<HTMLDivElement>;
  focusFieldId?: string | null;
};

// Every screen's content column. The zoom is the theme's text size.
const column = "mx-auto w-full max-w-[min(var(--f-width),100%)] [zoom:var(--f-zoom)]";
const card =
  "group-data-[container=card]/form:my-8 group-data-[container=card]/form:max-w-[min(var(--f-width),calc(100%-2rem))] group-data-[container=card]/form:rounded-[var(--f-radius-box)] group-data-[container=card]/form:border group-data-[container=card]/form:border-[var(--f-border)] group-data-[container=card]/form:bg-[var(--f-surface)] group-data-[container=card]/form:shadow-[0_12px_40px_-20px_rgb(0_0_0/0.25)]";
const centered = "group-data-[align=center]/form:text-center";
const centeredRow = "group-data-[align=center]/form:justify-center";
const heading = "font-[family-name:var(--f-heading)]";

function Header({ form, compact }: { form: RenderableForm; compact?: boolean }) {
  const { theme } = form;
  return (
    <header className={centered}>
      {theme.coverUrl && theme.coverStyle === "inline" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={theme.coverUrl} alt="" className={cn("w-full rounded-[var(--f-radius-box)] object-cover", compact ? "mb-6 h-32" : "mb-8 h-40 sm:h-52")} />
      )}
      <h1 className={cn(heading, "font-semibold tracking-tight", compact ? "text-2xl" : "text-3xl")}>
        {form.title || <span className="text-[var(--f-muted)]">Your form title</span>}
      </h1>
      {form.description && <p className="mt-3 whitespace-pre-line text-lg leading-relaxed text-[var(--f-muted)]">{form.description}</p>}
    </header>
  );
}

function PrimaryButton({ children, pending, onClick, type = "button", className }: {
  children: React.ReactNode;
  pending?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={pending}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-[var(--f-radius)] border border-[var(--f-btn-border)] bg-[var(--f-btn-bg)] px-6 font-semibold text-[var(--f-btn-fg)] transition-opacity hover:opacity-90 group-data-[button-width=full]/form:w-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--f-accent-soft)] disabled:opacity-60",
        className,
      )}
    >
      {pending ? "Sending…" : children}
    </button>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <div className="h-1 w-full bg-[var(--f-accent-soft)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className="h-full bg-[var(--f-accent)] transition-[width] duration-300" style={{ width: `${value * 100}%` }} />
    </div>
  );
}

function FieldBlock({ field, index, answers, errors, setAnswer, large, onEnter }: {
  field: Field;
  index?: number;
  answers: Answers;
  errors: Errors;
  setAnswer: (id: string, v: AnswerValue | undefined) => void;
  large?: boolean;
  onEnter?: () => void;
}) {
  const labelId = `f-${field.id}-label`;
  const error = errors[field.id];
  return (
    <fieldset id={`f-${field.id}`} aria-describedby={error ? `f-${field.id}-error` : undefined} className="min-w-0 scroll-mt-24">
      <legend id={labelId} className={cn("w-full font-semibold", large ? "text-2xl leading-snug" : "text-lg")}>
        {index !== undefined && <span className="mr-2 text-[var(--f-muted)]">{index}.</span>}
        {field.label || <span className="text-[var(--f-muted)]">Your question</span>}
        {field.required && (
          <span className="ml-1 text-[var(--f-accent)]" aria-label="required">
            *
          </span>
        )}
      </legend>
      {field.description && <p className="mt-1.5 whitespace-pre-line text-[var(--f-muted)]">{field.description}</p>}
      <div className={cn("text-left", large ? "mt-6" : "mt-3")}>
        <FieldInput
          field={field}
          value={answers[field.id]}
          onChange={(v) => setAnswer(field.id, v)}
          invalid={Boolean(error)}
          labelId={labelId}
          large={large}
          onEnter={onEnter}
        />
      </div>
      {error && (
        <p id={`f-${field.id}-error`} className="mt-2 text-sm font-medium text-red-500">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function ClassicLayout({ form, answers, errors, setAnswer, setErrors, submit, pending, formError, preview, focusFieldId }: LayoutProps) {
  const pages = useMemo(() => toPages(form.fields), [form.fields]);
  const [page, setPage] = useState(0);
  const current = pages[Math.min(page, pages.length - 1)];
  const last = page >= pages.length - 1;
  const showProgress = form.settings.showProgress && pages.length > 1;

  // Number questions across pages so respondents can keep their place.
  const numbers = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const f of form.fields) if (isInput(f.type)) map.set(f.id, ++n);
    return map;
  }, [form.fields]);

  const scrollTo = (id: string) =>
    document.getElementById(`f-${id}`)?.scrollIntoView({ behavior: "smooth", block: preview ? "nearest" : "start" });

  useEffect(() => {
    if (!focusFieldId) return;
    const target = pages.findIndex((p) => p.section?.id === focusFieldId || p.fields.some((f) => f.id === focusFieldId));
    if (target < 0) return;
    setPage(target);
    requestAnimationFrame(() => document.getElementById(`f-${focusFieldId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }, [focusFieldId, pages]);

  async function next() {
    if (!last) {
      const errs = validate(current.fields, answers);
      if (Object.keys(errs).length) {
        setErrors(errs);
        scrollTo(Object.keys(errs)[0]);
        return;
      }
      setPage((p) => p + 1);
      if (!preview) window.scrollTo({ top: 0 });
      return;
    }
    const bad = await submit();
    if (bad) {
      const target = pages.findIndex((p) => p.fields.some((f) => f.id === bad));
      if (target >= 0) setPage(target);
      requestAnimationFrame(() => scrollTo(bad));
    }
  }

  return (
    <>
      {showProgress && (
        <div className="sticky top-0 z-10">
          <Progress value={(page + 1) / pages.length} />
        </div>
      )}
      {page === 0 && <Cover theme={form.theme} />}
      <BrandBar theme={form.theme} />
      <form
        className={cn(column, card, "px-5 py-12 sm:px-8 sm:py-16", form.theme.logoUrl && "pt-8 sm:pt-10")}
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
        noValidate
      >
        {page === 0 ? (
          <Header form={form} />
        ) : (
          <header key={page} className="group-data-[align=center]/form:text-center animate-in fade-in duration-300">
            <p className="text-sm text-[var(--f-muted)]">
              Page {page + 1} of {pages.length}
            </p>
            <h2 className={cn(heading, "mt-2 text-2xl font-semibold tracking-tight")}>{current.section?.label || `Page ${page + 1}`}</h2>
            {current.section?.description && <p className="mt-2 whitespace-pre-line text-[var(--f-muted)]">{current.section.description}</p>}
          </header>
        )}

        <div key={`p${page}`} className="mt-10 flex flex-col gap-[var(--f-gap)] animate-in fade-in duration-300">
          {current.fields.map((f) => (
            <FieldBlock key={f.id} field={f} index={numbers.get(f.id)} answers={answers} errors={errors} setAnswer={setAnswer} />
          ))}
        </div>

        {formError && (
          <p role="alert" className="mt-8 text-sm font-medium text-red-500">
            {formError}
          </p>
        )}

        <div className={cn("mt-12 flex items-center gap-3", centeredRow)}>
          {page > 0 && (
            <button
              type="button"
              onClick={() => setPage((p) => p - 1)}
              className="h-12 rounded-[var(--f-radius)] border border-[var(--f-border)] px-5 font-medium hover:bg-[var(--f-accent-soft)]"
            >
              Back
            </button>
          )}
          <PrimaryButton type="submit" pending={pending}>
            {last ? form.settings.submitLabel : "Next"}
          </PrimaryButton>
        </div>
      </form>
    </>
  );
}

function FocusLayout({ form, answers, errors, setAnswer, setErrors, submit, pending, formError, preview, rootRef, focusFieldId }: LayoutProps) {
  // Step 0 is the welcome screen; then one step per field (sections become interstitials).
  const steps = form.fields;
  const [rawStep, setStep] = useState(0);
  // Questions can disappear while previewing; never point past the last one.
  const step = Math.min(rawStep, steps.length);
  const field = step > 0 ? steps[step - 1] : undefined;
  const isLast = step === steps.length;
  const inputCount = steps.filter((f) => isInput(f.type)).length;
  const answeredBefore = steps.slice(0, Math.max(0, step - 1)).filter((f) => isInput(f.type)).length;

  const next = useCallback(async () => {
    if (field && isInput(field.type)) {
      const errs = validate([field], answers);
      if (Object.keys(errs).length) {
        setErrors(errs);
        return;
      }
    }
    if (!isLast) {
      setStep((s) => s + 1);
      return;
    }
    const bad = await submit();
    if (bad) {
      const idx = steps.findIndex((f) => f.id === bad);
      if (idx >= 0) setStep(idx + 1);
    }
  }, [field, answers, isLast, setErrors, submit, steps]);

  const back = () => setStep((s) => Math.max(0, s - 1));

  useEffect(() => {
    if (!focusFieldId) return;
    const idx = steps.findIndex((f) => f.id === focusFieldId);
    if (idx >= 0) setStep(idx + 1);
  }, [focusFieldId, steps]);

  // Live form: put the cursor in the new question's input. Never in the builder preview,
  // where it would steal focus from the editor.
  const stepRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview || step === 0) return;
    stepRef.current?.querySelector<HTMLElement>("input:not([type=radio]):not([type=checkbox]), textarea, select")?.focus();
  }, [step, preview]);

  // Keyboard: letters pick options, digits pick scale values, Enter continues.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      // In the builder preview, only react while focus is inside the preview.
      if (preview && !rootRef.current?.contains(target)) return;
      if (target.closest("input, textarea, select")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Enter") {
        if (target.closest("button")) return;
        e.preventDefault();
        next();
        return;
      }
      if (!field) return;
      const key = e.key.toUpperCase();
      if (field.type === "single_choice" || field.type === "yes_no" || field.type === "multi_choice") {
        const opts = field.type === "yes_no" ? ["Yes", "No"] : field.settings.options;
        const o = opts["ABCDEFGHIJKLMNOPQRSTUVWXYZ".indexOf(key)];
        if (!o || key.length !== 1) return;
        if (field.type === "multi_choice") {
          const cur = (answers[field.id] as string[] | undefined) ?? [];
          const nextVals = cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o];
          setAnswer(field.id, nextVals.length ? field.settings.options.filter((x) => nextVals.includes(x)) : undefined);
        } else {
          setAnswer(field.id, o);
        }
      } else if ((field.type === "rating" || field.type === "scale") && /^\d$/.test(e.key)) {
        const n = Number(e.key);
        const [lo, hi] = field.type === "rating" ? [1, field.settings.max] : [field.settings.min, field.settings.max];
        const v = n === 0 && hi === 10 && lo === 1 ? 10 : n;
        if (v >= lo && v <= hi) setAnswer(field.id, v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [field, answers, next, setAnswer, preview, rootRef]);

  const progress = inputCount ? answeredBefore / inputCount : 0;

  return (
    <div className="flex flex-1 flex-col">
      {form.settings.showProgress && step > 0 && <Progress value={progress} />}
      {step === 0 && <Cover theme={form.theme} />}
      <BrandBar theme={form.theme} />
      <div className="flex flex-1 items-center">
        <div key={step} ref={stepRef} className={cn(column, card, centered, "px-5 py-14 animate-in fade-in slide-in-from-bottom-3 duration-300 sm:px-8")}>
          {step === 0 ? (
            <div>
              <Header form={form} />
              <PrimaryButton className="mt-10" onClick={next}>
                Start
              </PrimaryButton>
              <p className={cn("mt-3 flex items-center gap-1.5 text-sm text-[var(--f-muted)]", centeredRow)}>
                press <kbd className="font-semibold">Enter</kbd> <CornerDownLeft className="size-3.5" aria-hidden />
              </p>
            </div>
          ) : field && field.type === "section" ? (
            <div>
              <h2 className={cn(heading, "text-3xl font-semibold tracking-tight")}>{field.label || "Next section"}</h2>
              {field.description && <p className="mt-3 whitespace-pre-line text-lg text-[var(--f-muted)]">{field.description}</p>}
              <PrimaryButton className="mt-10" onClick={next}>
                {isLast ? form.settings.submitLabel : "Continue"}
              </PrimaryButton>
            </div>
          ) : field ? (
            <div>
              <FieldBlock field={field} answers={answers} errors={errors} setAnswer={setAnswer} large onEnter={next} />
              {formError && (
                <p role="alert" className="mt-6 text-sm font-medium text-red-500">
                  {formError}
                </p>
              )}
              <div className={cn("mt-8 flex items-center gap-3", centeredRow)}>
                <PrimaryButton onClick={next} pending={pending}>
                  {isLast ? form.settings.submitLabel : "OK"}
                </PrimaryButton>
                <span className="hidden items-center gap-1.5 text-sm text-[var(--f-muted)] sm:flex">
                  {field.type === "long_text" ? (
                    <>
                      press <kbd className="font-semibold">Ctrl + Enter</kbd>
                    </>
                  ) : (
                    <>
                      press <kbd className="font-semibold">Enter</kbd> <CornerDownLeft className="size-3.5" aria-hidden />
                    </>
                  )}
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {step > 0 && (
        <div className="sticky bottom-4 ml-auto mr-4 flex overflow-hidden rounded-[var(--f-radius)] border border-[var(--f-border)] bg-[var(--f-surface)]">
          <button type="button" onClick={back} aria-label="Previous question" className="flex size-10 items-center justify-center hover:bg-[var(--f-accent-soft)]">
            <ArrowUp className="size-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next question"
            className="flex size-10 items-center justify-center border-l border-[var(--f-border)] hover:bg-[var(--f-accent-soft)]"
          >
            <ArrowDown className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function Ending({ settings, preview, onRestart, theme }: { settings: FormSettings; preview: boolean; onRestart: () => void; theme: Theme }) {
  const { thankYou } = settings;
  return (
    <>
      <BrandBar theme={theme} />
      <div role="status" className={cn(column, card, centered, "flex flex-1 flex-col justify-center px-5 py-16 animate-in fade-in duration-300 sm:px-8 group-data-[container=card]/form:my-auto group-data-[container=card]/form:flex-none")}>
        <h1 className={cn(heading, "text-3xl font-semibold tracking-tight")}>{thankYou.title}</h1>
        {thankYou.message && <p className="mt-3 whitespace-pre-line text-lg text-[var(--f-muted)]">{thankYou.message}</p>}
        <div className={cn("mt-8 flex flex-wrap items-center gap-4", centeredRow)}>
          {thankYou.buttonLabel && thankYou.buttonUrl && (
            <a
              href={thankYou.buttonUrl}
              target="_top"
              rel="noreferrer"
              className="inline-flex h-12 items-center rounded-[var(--f-radius)] border border-[var(--f-btn-border)] bg-[var(--f-btn-bg)] px-6 font-semibold text-[var(--f-btn-fg)] hover:opacity-90"
            >
              {thankYou.buttonLabel}
            </a>
          )}
          {preview && (
            <button type="button" onClick={onRestart} className="text-sm text-[var(--f-muted)] underline underline-offset-4 hover:text-[var(--f-fg)]">
              Restart preview
            </button>
          )}
        </div>
      </div>
    </>
  );
}
