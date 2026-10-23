"use client";

import { ArrowUp, Sparkles, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { RelativeTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import type { AskResult, Citation } from "@/lib/ai/ask-types";
import { cn } from "@/lib/utils";
import { askAction, deleteAskAction } from "../../actions";

type Turn = { id: number; savedId?: string; question: string; result?: AskResult; error?: string; createdAt?: string };
type HistoryEntry = { id: string; question: string; result: AskResult; createdAt: string };

export function AskPanel({
  formId,
  total,
  suggestions,
  history,
}: {
  formId: string;
  total: number;
  suggestions: string[];
  history: HistoryEntry[];
}) {
  const [turns, setTurns] = useState<Turn[]>(() =>
    history.map((h, i) => ({ id: -1 - i, savedId: h.id, question: h.question, result: h.result, createdAt: h.createdAt })),
  );
  const [question, setQuestion] = useState("");
  const [pending, startTransition] = useTransition();
  const nextId = useRef(0);

  function ask(q: string) {
    const text = q.trim();
    if (!text || pending) return;
    const id = nextId.current++;
    setTurns((t) => [{ id, question: text }, ...t]);
    setQuestion("");
    startTransition(async () => {
      const res = await askAction(formId, text);
      setTurns((t) =>
        t.map((x) =>
          x.id === id ? ("error" in res ? { ...x, error: res.error } : { ...x, savedId: res.id, result: res, createdAt: new Date().toISOString() }) : x,
        ),
      );
    });
  }

  return (
    <div className="mt-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="rounded-2xl border-2 border-foreground bg-card p-2 focus-within:shadow-[0_0_0_4px_hsl(var(--highlight))]"
      >
        <label htmlFor="ask" className="sr-only">
          Ask a question about your responses
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="ask"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(question);
              }
            }}
            rows={1}
            maxLength={500}
            placeholder={`Ask anything about ${total} ${total === 1 ? "response" : "responses"}…`}
            className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-lg placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <Button type="submit" size="icon" className="size-11 shrink-0 rounded-xl" disabled={!question.trim() || pending} aria-label="Ask">
            <ArrowUp />
          </Button>
        </div>
      </form>

      {turns.length === 0 && (
        <div className="mt-6">
          <p className="text-sm text-muted-foreground">Try one of these</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => ask(s)}
                className="rounded-full border bg-card px-3.5 py-1.5 text-left text-sm transition-colors hover:border-foreground/40"
              >
                {s}
              </button>
            ))}
          </div>
          <p className="mt-8 max-w-prose text-sm text-muted-foreground">
            Answers use exact counts from every response, and quote the individual responses they rely on, so you can check each claim.
          </p>
        </div>
      )}

      {turns.length > 0 && <h2 className="mt-10 text-sm font-medium text-muted-foreground">Your questions</h2>}
      <ol className="mt-4 space-y-12">
        {turns.map((t) => (
          <li key={t.id}>
            <div className="flex items-start justify-between gap-4">
              <p className="text-lg font-semibold">{t.question}</p>
              {t.savedId && (
                <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                  {t.createdAt && <RelativeTime date={t.createdAt} />}
                  <button
                    type="button"
                    aria-label="Delete this question"
                    title="Delete"
                    onClick={() => {
                      const savedId = t.savedId!;
                      setTurns((all) => all.filter((x) => x.id !== t.id));
                      deleteAskAction(savedId);
                    }}
                    className="ml-1 flex size-7 items-center justify-center rounded-md hover:bg-accent hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </span>
              )}
            </div>
            {t.error ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {t.error}
              </p>
            ) : !t.result ? (
              <p className="mt-3 flex items-center gap-2 text-muted-foreground" role="status">
                <Sparkles className="size-4 animate-pulse" aria-hidden />
                Reading responses…
              </p>
            ) : (
              <AnswerView turnId={t.id} result={t.result} />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function AnswerView({ turnId, result }: { turnId: number; result: AskResult }) {
  const [active, setActive] = useState<number | null>(null);
  const focus = (n: number) => {
    setActive(n);
    document.getElementById(`cite-${turnId}-${n}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const chips = (cites: number[]) =>
    cites.map((n) => (
      <button
        key={n}
        type="button"
        onClick={() => focus(n)}
        aria-label={`Show response ${n}`}
        className="ml-1 inline-flex h-5 min-w-5 -translate-y-0.5 items-center justify-center rounded-sm bg-highlight px-1 align-middle text-[11px] font-semibold text-highlight-foreground hover:ring-2 hover:ring-foreground/30"
      >
        {n}
      </button>
    ));

  return (
    <div className="mt-3">
      <div className="max-w-[68ch] text-[1.0625rem] leading-relaxed">
        <p>{result.lead}</p>
        {result.points.length > 0 && (
          <ul className="mt-3 space-y-2">
            {result.points.map((p, i) => (
              <li key={i} className="flex gap-2.5">
                <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-foreground/50" />
                <span>
                  {p.text}
                  {chips(p.cites)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {result.citations.length > 0 && (
        <div className="mt-6">
          <p className="text-sm text-muted-foreground">
            Evidence from {result.citations.length} {result.citations.length === 1 ? "response" : "responses"}
            {result.total > result.searched ? `, found among ${result.total}` : ""}
          </p>
          <ol className="mt-3 grid gap-3 md:grid-cols-2">
            {result.citations.map((c) => (
              <CitationCard key={c.n} id={`cite-${turnId}-${c.n}`} citation={c} active={active === c.n} />
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function CitationCard({ id, citation, active }: { id: string; citation: Citation; active: boolean }) {
  const rows = citation.content.split("\n").map((line) => {
    const at = line.indexOf(": ");
    return at > 0 ? { label: line.slice(0, at), value: line.slice(at + 2) } : { label: "", value: line };
  });

  const highlight = (value: string) => {
    const q = citation.quote;
    const at = q ? value.indexOf(q) : -1;
    if (at < 0) {
      // The quote may span the "Label: value" prefix; fall back to matching inside the value.
      const inner = q && q.includes(": ") ? q.slice(q.indexOf(": ") + 2) : "";
      const j = inner ? value.indexOf(inner) : -1;
      if (j < 0) return value;
      return (
        <>
          {value.slice(0, j)}
          <span className="mark">{inner}</span>
          {value.slice(j + inner.length)}
        </>
      );
    }
    return (
      <>
        {value.slice(0, at)}
        <span className="mark">{q}</span>
        {value.slice(at + q.length)}
      </>
    );
  };

  return (
    <li id={id} className={cn("scroll-mt-24 rounded-xl border bg-card p-4 transition-shadow", active && "ring-2 ring-foreground")}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="flex h-5 min-w-5 items-center justify-center rounded-sm bg-highlight px-1 font-semibold text-highlight-foreground">{citation.n}</span>
        <time dateTime={citation.submittedAt}>{new Date(citation.submittedAt).toLocaleDateString()}</time>
      </div>
      <dl className="mt-3 space-y-2">
        {rows.map((r, i) => (
          <div key={i}>
            {r.label && <dt className="text-xs text-muted-foreground">{r.label}</dt>}
            <dd className="voice text-base">{highlight(r.value)}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
