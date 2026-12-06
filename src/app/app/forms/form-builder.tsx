"use client";

import { Eye, Monitor, Smartphone, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FIELD_ICONS } from "@/components/field-icons";
import { FormRenderer } from "@/components/form-renderer/form-renderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { applyEdit, type FormDraft, type FormEdit } from "@/lib/forms/ai-edit";
import { CONTROL_RADII, isDark, type FormSettings, type Theme } from "@/lib/forms/design";
import { defaultSettings, isInput, type Field, type FieldType } from "@/lib/forms/fields";
import { cn } from "@/lib/utils";
import type { FormInput } from "@/lib/validators";
import { generateFormAction, saveForm } from "../actions";
import { AIPanel } from "./builder/ai-panel";
import { AddFieldButton } from "./builder/add-field";
import { Row } from "./builder/controls";
import { DesignPanel } from "./builder/design-panel";
import { FieldCard, type Draft } from "./builder/field-card";
import { SettingsPanel } from "./builder/settings-panel";
import { templates } from "./templates";

type ExistingForm = { id: string; title: string; description: string; fields: Field[]; theme: Theme; settings: FormSettings };

let nextKey = 0;
const newKey = () => `f${nextKey++}`;

export function FormBuilder({ form }: { form?: ExistingForm }) {
  const [start, setStart] = useState<FormInput | null>(form ?? null);
  if (!start) return <TemplatePicker onPick={setStart} />;
  return <Editor formId={form?.id ?? null} initial={start} />;
}

// ---------------------------------------------------------------------------

const EXAMPLES = [
  "Waitlist sign-up for a meal-kit startup, ask about diet and city",
  "Post-workshop feedback with NPS and what to improve",
  "Volunteer application for an animal shelter",
  "Bug report form for a mobile app",
];

function AIPrompt({ onDone }: { onDone: (f: FormInput) => void }) {
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Arriving via "Create with AI" (#ai): put the cursor straight in the prompt.
  useEffect(() => {
    if (window.location.hash === "#ai") document.getElementById("ai-prompt")?.focus();
  }, []);

  function run(text = prompt) {
    setError(null);
    startTransition(async () => {
      const res = await generateFormAction(text);
      if ("error" in res) setError(res.error);
      else onDone(res.form);
    });
  }

  return (
    <section id="ai" aria-labelledby="ai-heading" className="relative scroll-mt-8 overflow-hidden rounded-2xl bg-foreground p-6 text-background dark:border dark:border-highlight/30 dark:bg-card dark:text-foreground sm:p-8">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-highlight" aria-hidden />
        <h2 id="ai-heading" className="font-semibold">
          Create with AI
        </h2>
      </div>
      <p className="mt-1 text-background/70 dark:text-foreground/70">Describe the form you need. You’ll get questions, answer types, pages and a theme to edit.</p>
      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <label htmlFor="ai-prompt" className="sr-only">
          Describe your form
        </label>
        <div className="rounded-xl bg-background p-2 text-foreground focus-within:ring-2 focus-within:ring-highlight">
          <textarea
            id="ai-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (prompt.trim()) run();
              }
            }}
            rows={2}
            maxLength={2000}
            disabled={pending}
            placeholder="e.g. Registration for a 2-day design conference with ticket type, workshop choices and dietary needs"
            className="w-full resize-none bg-transparent px-2 py-1.5 text-lg placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <div className="flex items-center justify-between gap-3 px-1">
            <span className="text-xs text-muted-foreground">{pending ? "Drafting questions, choosing answer types…" : "Enter to generate"}</span>
            <Button type="submit" isLoading={pending} disabled={!prompt.trim()}>
              <Sparkles />
              Generate form
            </Button>
          </div>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            disabled={pending}
            onClick={() => {
              setPrompt(ex);
              run(ex);
            }}
            className="rounded-full border border-background/20 px-3 py-1 text-sm text-background/80 transition-colors hover:border-background/50 hover:text-background disabled:opacity-50 dark:border-foreground/20 dark:text-foreground/80 dark:hover:border-foreground/50 dark:hover:text-foreground"
          >
            {ex}
          </button>
        ))}
      </div>
    </section>
  );
}

function TemplatePicker({ onPick }: { onPick: (t: FormInput) => void }) {
  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/app" className="rounded-sm text-sm text-muted-foreground hover:text-foreground">
        Forms
      </Link>
      <h1 className="mt-1 text-3xl font-semibold">What are you building?</h1>
      <p className="mt-2 max-w-xl text-lg text-muted-foreground">Let AI draft it, or start from a template. Everything stays editable.</p>

      <div className="mt-8">
        <AIPrompt onDone={onPick} />
      </div>

      <h2 className="mt-12 text-lg font-semibold">Or start from a template</h2>
      <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => {
          const dark = isDark(t.theme.background);
          const inputs = t.fields.filter((f) => isInput(f.type));
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onPick(t)}
                className="group flex h-full w-full flex-col overflow-hidden rounded-xl border bg-card text-left transition-all hover:-translate-y-0.5 hover:border-foreground/40 hover:shadow-[0_12px_32px_-16px_rgb(0_0_0/0.3)]"
              >
                {/* Mini rendering of the template in its own theme */}
                <span
                  className="block h-36 overflow-hidden border-b px-5 pt-5"
                  style={{ background: t.theme.background, color: dark ? "#F3F4F6" : "#1A1D24", fontFamily: `var(--font-${t.theme.font})` }}
                >
                  {t.id === "blank" ? (
                    <span className="flex h-full items-center justify-center pb-5 text-4xl font-light opacity-30">+</span>
                  ) : (
                    <>
                      <span className="block truncate text-base font-semibold">{t.title}</span>
                      <span className="mt-3 flex flex-col gap-2 opacity-90">
                        {inputs.slice(0, 2).map((f) => (
                          <span key={f.label} className="block">
                            <span className="block truncate text-[11px]">{f.label}</span>
                            <span
                              className="mt-1 block h-5 border bg-white/60"
                              style={{ borderRadius: CONTROL_RADII[t.theme.radius], borderColor: "currentColor", opacity: 0.35 }}
                            />
                          </span>
                        ))}
                      </span>
                      <span
                        className="mt-3 block h-5 w-16"
                        style={{ background: t.theme.accent, borderRadius: CONTROL_RADII[t.theme.radius] }}
                      />
                    </>
                  )}
                </span>
                <span className="flex flex-1 flex-col p-5">
                  <span className="text-xs font-medium text-muted-foreground">{t.category}</span>
                  <span className="mt-1 text-lg font-semibold">{t.name}</span>
                  <span className="mt-1 text-sm text-muted-foreground">{t.summary}</span>
                  {t.id !== "blank" && (
                    <span className="mt-4 flex flex-wrap gap-1.5">
                      {[...new Set(inputs.map((f) => f.type))].slice(0, 5).map((type) => {
                        const Icon = FIELD_ICONS[type];
                        return (
                          <span key={type} className="flex size-6 items-center justify-center rounded-md bg-muted" title={type}>
                            <Icon className="size-3.5" aria-hidden />
                          </span>
                        );
                      })}
                      <span className="ml-1 self-center text-xs text-muted-foreground">
                        {inputs.length} questions{t.settings.layout === "focus" ? ", one at a time" : ""}
                      </span>
                    </span>
                  )}
                  <span className="mt-auto pt-5 text-sm font-semibold underline-offset-4 group-hover:underline">
                    {t.id === "blank" ? "Start blank" : "Use template"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------

type Tab = "questions" | "design" | "settings";

function newField(type: FieldType): Draft {
  return { key: newKey(), type, label: "", description: "", required: false, settings: defaultSettings(type) } as Draft;
}

function Editor({ formId, initial }: { formId: string | null; initial: FormInput }) {
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [fields, setFields] = useState<Draft[]>(() => initial.fields.map((f) => ({ ...f, key: newKey() }) as Draft));
  const [theme, setTheme] = useState<Theme>(initial.theme);
  const [settings, setSettings] = useState<FormSettings>(initial.settings);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("questions");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState<{ message: string; path: (string | number)[] } | null>(null);
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<"draft" | "publish" | null>(null);
  const isNew = formId === null;

  // The AI answers seconds later, so its edits apply to whatever the draft is by then.
  const draft = useMemo<FormDraft>(() => ({ title, description, fields, theme, settings }), [title, description, fields, theme, settings]);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  function restore(d: FormDraft) {
    draftRef.current = d;
    setTitle(d.title);
    setDescription(d.description);
    setFields(d.fields);
    setTheme(d.theme);
    setSettings(d.settings);
    setActiveKey((k) => (d.fields.some((f) => f.key === k) ? k : null));
    setError(null);
  }

  function applyAI(edit: FormEdit) {
    const before = draftRef.current;
    const { next, changes, firstTouched, removedSaved } = applyEdit(before, edit, newKey);
    if (changes.length) {
      restore(next);
      // Bring the changed question into view in the editor and the preview.
      if (firstTouched) setActiveKey(firstTouched);
    }
    return { before, after: next, changes, removedSaved };
  }

  const numbers = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const f of fields) if (isInput(f.type)) map.set(f.key, ++n);
    return map;
  }, [fields]);

  const invalidIndex = error?.path[0] === "fields" && typeof error.path[1] === "number" ? error.path[1] : null;
  const fieldError = (scope: string) =>
    error?.path[0] === scope ? { [String(error.path[error.path.length - 1])]: error.message } : ({} as Record<string, string>);

  function insertAfterActive(draft: Draft) {
    setFields((fs) => {
      const at = fs.findIndex((f) => f.key === activeKey);
      if (at < 0) return [...fs, draft];
      return [...fs.slice(0, at + 1), draft, ...fs.slice(at + 1)];
    });
    setActiveKey(draft.key);
    // Once rendered, move the cursor into the new field's question text.
    setTimeout(() => {
      const input = document.getElementById(`${draft.key}-label`);
      input?.focus();
      input?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 50);
  }

  const update = (key: string, next: Draft) => setFields((fs) => fs.map((f) => (f.key === key ? next : f)));
  const move = (i: number, dir: -1 | 1) =>
    setFields((fs) => {
      const next = [...fs];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  function save(publish: boolean) {
    setError(null);
    setAction(publish ? "publish" : "draft");
    const payload = { title, description, theme, settings, fields: fields.map(({ key: _k, ...f }) => f) };
    startTransition(async () => {
      const result = await saveForm(formId, payload, publish);
      if (result?.error) {
        const path = result.path ?? [];
        setError({ message: result.error, path });
        setShowPreview(false);
        if (path[0] === "theme") setTab("design");
        else if (path[0] === "settings") setTab("settings");
        else {
          setTab("questions");
          if (path[0] === "fields" && typeof path[1] === "number") setActiveKey(fields[path[1]]?.key ?? null);
        }
      }
    });
  }

  const previewForm = useMemo(
    () => ({
      title,
      description,
      theme,
      settings,
      fields: fields.map(
        (f) =>
          ({
            ...f,
            id: f.key,
            settings: "options" in f.settings ? { ...f.settings, options: f.settings.options.filter((o) => o.trim()) } : f.settings,
          }) as Field,
      ),
    }),
    [title, description, theme, settings, fields],
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: "questions", label: `Questions (${numbers.size})` },
    { id: "design", label: "Design" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <div className="-mx-5 -my-8 sm:-mx-8 md:-mx-12 md:-my-12">
      {/* Top bar */}
      <div className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <div className="min-w-0">
            <Link href={isNew ? "/app" : `/app/forms/${formId}`} className="rounded-sm text-sm text-muted-foreground hover:text-foreground">
              {isNew ? "Forms" : "Back to responses"}
            </Link>
            <p className="truncate font-semibold">{title || (isNew ? "New form" : "Edit form")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" className="xl:hidden" onClick={() => setShowPreview((v) => !v)} aria-pressed={showPreview}>
              <Eye />
              <span className="hidden sm:inline">{showPreview ? "Back to editor" : "Preview"}</span>
            </Button>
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
        <div role="tablist" aria-label="Builder sections" className={cn("flex gap-6 px-5 sm:px-8", showPreview && "hidden xl:flex")}>
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                window.scrollTo({ top: 0 });
              }}
              className="-mb-px border-b-2 border-transparent py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-selected:border-foreground aria-selected:text-foreground"
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-[calc(100vh-7.5rem)] flex-col xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Editor column. Below xl the wrapper dissolves so the AI panel can sit under the preview too. */}
        <div className="contents xl:flex xl:min-w-0 xl:flex-col">
          <div className={cn("flex-1 px-5 py-8 sm:px-8 md:px-10", showPreview && "hidden xl:block")}>
          <div className="mx-auto max-w-2xl">
            {error && (
              <p role="alert" className="mb-6 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                {invalidIndex !== null ? `Question ${invalidIndex + 1}: ` : ""}
                {error.message}
              </p>
            )}

            {tab === "questions" && (
              <div className="space-y-8">
                <section className="space-y-4 rounded-xl border bg-card p-5">
                  <Row label="Form title" htmlFor="title">
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Customer onboarding survey"
                      maxLength={200}
                      className="h-11 text-lg font-semibold"
                      aria-invalid={error?.path[0] === "title"}
                    />
                  </Row>
                  <Row label="Intro (optional)" htmlFor="description">
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Tell people why you’re asking and how long it takes."
                      rows={2}
                      maxLength={2000}
                      className="min-h-[64px]"
                    />
                  </Row>
                </section>

                <section aria-label="Questions">
                  <ol className="space-y-2">
                    {fields.map((f, i) => (
                      <FieldCard
                        key={f.key}
                        field={f}
                        number={numbers.get(f.key) ?? null}
                        active={activeKey === f.key}
                        invalid={invalidIndex === i}
                        first={i === 0}
                        last={i === fields.length - 1}
                        onActivate={() => setActiveKey(f.key)}
                        onChange={(next) => update(f.key, next)}
                        onMove={(dir) => move(i, dir)}
                        onDuplicate={() => {
                          const { id: _id, ...rest } = f;
                          insertAfterActive({ ...structuredClone(rest), key: newKey() } as Draft);
                        }}
                        onRemove={() => {
                          setFields((fs) => fs.filter((x) => x.key !== f.key));
                          setActiveKey(null);
                        }}
                      />
                    ))}
                  </ol>
                  <div className="mt-4">
                    <AddFieldButton onAdd={(type) => insertAfterActive(newField(type))} />
                  </div>
                </section>
              </div>
            )}

            {tab === "design" && <DesignPanel theme={theme} onChange={setTheme} errors={fieldError("theme")} />}
            {tab === "settings" && <SettingsPanel settings={settings} onChange={setSettings} errors={fieldError("settings")} />}
          </div>
        </div>

          <AIPanel draft={draft} onApply={applyAI} onUndo={restore} />
        </div>

        {/* Live preview */}
        <aside aria-label="Live preview" className={cn("border-l bg-muted/60 p-5 sm:p-8", showPreview ? "block" : "hidden xl:block")}>
          <div className="xl:sticky xl:top-[8.5rem]">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-medium">Live preview</p>
              <div role="radiogroup" aria-label="Preview size" className="flex rounded-md border bg-card p-0.5">
                {(
                  [
                    ["desktop", Monitor, "Desktop"],
                    ["mobile", Smartphone, "Mobile"],
                  ] as const
                ).map(([value, Icon, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={device === value}
                    aria-label={label}
                    title={label}
                    onClick={() => setDevice(value)}
                    className={cn("flex size-7 items-center justify-center rounded-[5px]", device === value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
                  >
                    <Icon className="size-4" />
                  </button>
                ))}
              </div>
            </div>
            <div
              className={cn(
                "mx-auto overflow-hidden border bg-background shadow-[0_16px_48px_-24px_rgb(0_0_0/0.35)] transition-[max-width] duration-300",
                device === "mobile" ? "max-w-[390px] rounded-[28px] border-[6px] border-foreground/90" : "max-w-full rounded-xl",
              )}
            >
              <div className="h-[calc(100vh-14rem)] min-h-[480px] overflow-y-auto">
                <FormRenderer key={`${settings.layout}`} form={previewForm} slug="" mode="preview" focusFieldId={activeKey} />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
