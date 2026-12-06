"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FOLLOW_UP_MAX_LENGTH } from "@/lib/forms/follow-ups";

export type FollowUpQuestion = { index: number; question: string };

/** Asks the server for the next follow-up, saving an answer first if there is one. Throws if the answer may not be saved. */
export async function fetchFollowUp(
  slug: string,
  token: string,
  { answer, timeoutMs }: { answer?: { index: number; text: string }; timeoutMs: number },
): Promise<FollowUpQuestion | null> {
  const res = await fetch(`/api/f/${slug}/follow-up`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, answer }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message ?? "Couldn’t send your answer. Try again.");
  return body.next ?? null;
}

/** One AI follow-up question. The response itself is already saved, so skipping is always safe. */
export function FollowUpStep({
  slug,
  token,
  question,
  onNext,
}: {
  slug: string;
  token: string;
  question: FollowUpQuestion;
  /** Called with the next question, or null when finished or skipped. */
  onNext: (next: FollowUpQuestion | null) => void;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  useEffect(() => {
    window.scrollTo({ top: 0 });
    inputRef.current?.focus();
  }, []);

  async function send() {
    if (pending) return;
    if (!text.trim()) {
      onNext(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      onNext(await fetchFollowUp(slug, token, { answer: { index: question.index, text }, timeoutMs: 20_000 }));
    } catch (e) {
      const own = e instanceof Error && e.constructor === Error;
      setError(own ? e.message : "Couldn’t send your answer. Try again, or skip.");
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <p className="text-sm text-[var(--f-muted)]">
        {question.index === 0 ? "Your response is saved. One quick question, if you have a moment:" : "Thanks. One last question:"}
      </p>
      <label htmlFor={id} className="mt-3 block text-2xl font-semibold leading-snug">
        {question.question}
      </label>
      <textarea
        ref={inputRef}
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            send();
          }
        }}
        rows={4}
        maxLength={FOLLOW_UP_MAX_LENGTH}
        className="mt-6 block w-full resize-y rounded-[var(--f-radius-box)] border border-[var(--f-border)] bg-[var(--f-surface)] px-4 py-3 text-left text-lg text-[var(--f-fg)] outline-none focus:border-[var(--f-accent)] focus:ring-4 focus:ring-[var(--f-accent-soft)]"
      />
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-500">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-3 group-data-[align=center]/form:justify-center">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 items-center justify-center rounded-[var(--f-radius)] border border-[var(--f-btn-border)] bg-[var(--f-btn-bg)] px-6 font-semibold text-[var(--f-btn-fg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--f-accent-soft)] disabled:opacity-60 group-data-[button-width=full]/form:w-full"
        >
          {pending ? "Sending…" : "Send"}
        </button>
        <button
          type="button"
          onClick={() => onNext(null)}
          className="h-12 rounded-[var(--f-radius)] px-4 font-medium text-[var(--f-muted)] hover:text-[var(--f-fg)]"
        >
          Skip
        </button>
      </div>
    </form>
  );
}
