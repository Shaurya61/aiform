"use client";

import { ArrowUp, ChevronDown, ChevronUp, Loader2, Sparkles, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { FormDraft, FormEdit } from "@/lib/forms/ai-edit";
import { editFormAction } from "../../actions";

type Applied = { before: FormDraft; after: FormDraft; changes: string[]; removedSaved: number };
type Turn = { id: number; request: string; reply?: string; error?: string; skipped?: number; applied?: Applied; undone?: boolean };

const SUGGESTIONS = ["Make it feel more premium", "Shorten the questions", "Add an email question"];

const same = (a: FormDraft, b: FormDraft) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Chat docked to the bottom of the builder; edits the open draft on every tab. */
export function AIPanel({ draft, onApply, onUndo }: { draft: FormDraft; onApply: (edit: FormEdit) => Applied; onUndo: (d: FormDraft) => void }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(true);
  const nextId = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [turns, open]);

  // Grow with the text, up to a few lines.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  async function send(value: string) {
    const request = value.trim();
    if (!request || pending) return;
    const id = nextId.current++;
    const patch = (p: Partial<Turn>) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
    const history = turns
      .filter((t) => t.reply)
      .slice(-6)
      .map((t) => ({ request: t.request, reply: `${t.reply}${t.undone ? " (the user undid this)" : ""}` }));

    setTurns((ts) => [...ts, { id, request }]);
    setText("");
    setOpen(true);
    setPending(true);
    try {
      const res = await editFormAction({
        request,
        history,
        form: {
          ...draft,
          fields: draft.fields.map(({ key, type, label, description, required, settings }) => ({ key, type, label, description, required, settings })),
        },
      });
      if ("error" in res) patch({ error: res.error });
      else patch({ reply: res.edit.reply || "Done.", skipped: res.edit.skipped, applied: onApply(res.edit) });
    } catch {
      patch({ error: "Couldn’t reach the AI. Check your connection and try again." });
    } finally {
      setPending(false);
      inputRef.current?.focus({ preventScroll: true });
    }
  }

  // Undo is offered only while nothing has changed since, so it can't wipe out manual edits.
  const last = [...turns].reverse().find((t) => t.applied?.changes.length && !t.undone);
  const canUndo = last?.applied && !pending && same(draft, last.applied.after) ? last.id : null;

  return (
    <section aria-label="Edit with AI" className="sticky bottom-0 z-10 order-last mt-auto bg-background/95 px-5 pb-4 pt-2 backdrop-blur sm:px-8 md:px-10 xl:order-none">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-xl border bg-card shadow-[0_-8px_32px_-16px_rgb(0_0_0/0.3)] focus-within:border-foreground/40">
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-5 items-center justify-center rounded bg-highlight text-highlight-foreground">
              <Sparkles className="size-3" aria-hidden />
            </span>
            Edit with AI
          </h2>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Collapse AI panel" : "Expand AI panel"}
            className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </button>
        </div>

        {open && turns.length > 0 && (
          <div ref={logRef} role="log" aria-label="AI edits" className="mt-2 max-h-[24vh] space-y-4 overflow-y-auto border-y px-4 py-3 text-sm">
            {turns.map((t) => (
              <div key={t.id} className="space-y-2">
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-line break-words rounded-lg bg-muted px-3 py-1.5">{t.request}</p>
                {t.error ? (
                  <p role="alert" className="text-destructive">
                    {t.error}{" "}
                    <button type="button" onClick={() => send(t.request)} disabled={pending} className="font-medium underline underline-offset-4">
                      Try again
                    </button>
                  </p>
                ) : !t.reply ? (
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    Editing your form…
                  </p>
                ) : (
                  <div className={t.undone ? "opacity-60" : undefined}>
                    <p>{t.reply}</p>
                    {t.applied?.changes.length ? (
                      <ul className="mt-1.5 space-y-0.5 text-muted-foreground">
                        {t.applied.changes.map((c, i) => (
                          <li key={i} className="truncate" title={c}>
                            {c}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-muted-foreground">No changes made.</p>
                    )}
                    {Boolean(t.skipped) && <p className="mt-1 text-muted-foreground">Some changes weren’t valid and were left out.</p>}
                    {Boolean(t.applied?.removedSaved) && !t.undone && (
                      <p className="mt-1 text-destructive">Saving will also delete the answers to the removed questions.</p>
                    )}
                    {t.undone && <p className="mt-1 text-muted-foreground">Undone</p>}
                    {canUndo === t.id && t.applied && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => {
                          onUndo(t.applied!.before);
                          setTurns((ts) => ts.map((x) => (x.id === t.id ? { ...x, undone: true } : x)));
                        }}
                      >
                        <Undo2 />
                        Undo
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {open && turns.length === 0 && (
          <div className="flex flex-wrap gap-2 px-4 pt-2.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="shrink-0 rounded-full border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          className="flex items-end gap-2 p-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <label htmlFor="ai-edit" className="sr-only">
            Describe a change to your form
          </label>
          <textarea
            id="ai-edit"
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(text);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Describe a change, e.g. add a phone number and use a dark theme"
            className="min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <Button type="submit" size="icon" className="size-9 shrink-0" isLoading={pending} disabled={pending || !text.trim()} aria-label="Send">
            {!pending && <ArrowUp />}
          </Button>
        </form>
      </div>
    </section>
  );
}
