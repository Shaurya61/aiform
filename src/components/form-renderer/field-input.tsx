"use client";

import { ArrowDown, ArrowUp, Check, Star } from "lucide-react";
import type { AnswerValue, Field } from "@/lib/forms/fields";
import { cn } from "@/lib/utils";

/*
 * Inputs for every field type, styled entirely from the form theme's CSS variables
 * (--f-*), so they look right on any background the form owner picks.
 */

export const ctl =
  "w-full rounded-[var(--f-radius)] border border-[var(--f-control-border)] bg-[var(--f-control)] px-3.5 text-[var(--f-fg)] placeholder:text-[var(--f-muted)] transition-colors focus:border-[var(--f-accent)] focus:outline-none focus:ring-4 focus:ring-[var(--f-accent-soft)] focus-visible:ring-offset-0 aria-[invalid=true]:border-red-500 group-data-[input=underline]/form:rounded-none group-data-[input=underline]/form:border-x-0 group-data-[input=underline]/form:border-t-0 group-data-[input=underline]/form:border-b-2 group-data-[input=underline]/form:bg-transparent group-data-[input=underline]/form:px-0 group-data-[input=underline]/form:focus:ring-0";

const optionBox = (selected: boolean, invalid: boolean) =>
  cn(
    "flex w-full cursor-pointer items-center gap-3 rounded-[var(--f-radius)] border bg-[var(--f-control)] px-4 py-3 text-left transition-colors",
    "hover:border-[var(--f-accent)] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--f-accent-soft)]",
    selected ? "border-[var(--f-accent)] bg-[var(--f-accent-soft)]" : "border-[var(--f-control-border)]",
    invalid && !selected && "border-red-500",
  );

const KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function KeyHint({ i, selected }: { i: number; selected: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-[calc(var(--f-radius)/2)] border text-xs font-semibold",
        selected ? "border-[var(--f-accent)] bg-[var(--f-accent)] text-[var(--f-on-accent)]" : "border-[var(--f-border)] text-[var(--f-muted)]",
      )}
    >
      {KEYS[i]}
    </span>
  );
}

type Props = {
  field: Field;
  value: AnswerValue | undefined;
  onChange: (v: AnswerValue | undefined) => void;
  invalid: boolean;
  labelId: string;
  /** Focus layout: larger controls and letter key hints. */
  large?: boolean;
  onEnter?: () => void;
};

export function FieldInput({ field, value, onChange, invalid, labelId, large, onEnter }: Props) {
  const enter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && onEnter) {
      e.preventDefault();
      onEnter();
    }
  };
  const textSize = large ? "h-14 text-lg" : "h-11 text-base";

  switch (field.type) {
    case "short_text":
    case "email":
    case "phone":
    case "url":
    case "number":
    case "date": {
      const inputType = { short_text: "text", email: "email", phone: "tel", url: "url", number: "number", date: "date" }[field.type];
      const placeholder =
        "placeholder" in field.settings && field.settings.placeholder
          ? field.settings.placeholder
          : { short_text: "", email: "name@example.com", phone: "+1 555 000 0000", url: "example.com", number: "", date: "" }[field.type];
      return (
        <input
          type={inputType}
          inputMode={field.type === "number" ? "decimal" : undefined}
          aria-labelledby={labelId}
          aria-invalid={invalid}
          value={value === undefined ? "" : String(value)}
          onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)}
          onKeyDown={enter}
          placeholder={placeholder}
          maxLength={field.type === "short_text" ? field.settings.maxLength : undefined}
          min={field.type === "number" ? (field.settings.min ?? undefined) : undefined}
          max={field.type === "number" ? (field.settings.max ?? undefined) : undefined}
          autoComplete={field.type === "email" ? "email" : field.type === "phone" ? "tel" : "off"}
          className={cn(ctl, textSize)}
        />
      );
    }

    case "long_text":
      return (
        <textarea
          aria-labelledby={labelId}
          aria-invalid={invalid}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) enter(e);
          }}
          placeholder={field.settings.placeholder}
          maxLength={field.settings.maxLength}
          rows={large ? 4 : 5}
          className={cn(ctl, "rounded-[min(var(--f-radius),1.25rem)] py-3", large ? "text-lg" : "text-base")}
        />
      );

    case "single_choice":
    case "yes_no": {
      const opts = field.type === "yes_no" ? ["Yes", "No"] : field.settings.options;
      return (
        <div role="radiogroup" aria-labelledby={labelId} className={cn("grid gap-2", field.type === "yes_no" && "sm:max-w-sm sm:grid-cols-2")}>
          {opts.map((o, i) => (
            <label key={o} className={optionBox(value === o, invalid)}>
              <input type="radio" name={field.id} checked={value === o} onChange={() => onChange(o)} className="sr-only" />
              {large ? <KeyHint i={i} selected={value === o} /> : <Radio checked={value === o} />}
              <span className={large ? "text-lg" : ""}>{o}</span>
            </label>
          ))}
        </div>
      );
    }

    case "multi_choice": {
      const picked = (value as string[] | undefined) ?? [];
      const toggle = (o: string) => {
        const next = picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o];
        onChange(next.length ? field.settings.options.filter((x) => next.includes(x)) : undefined);
      };
      return (
        <div className="grid gap-2" role="group" aria-labelledby={labelId}>
          {field.settings.maxSelections && (
            <p className="text-sm text-[var(--f-muted)]">Pick up to {field.settings.maxSelections}</p>
          )}
          {field.settings.options.map((o, i) => (
            <label key={o} className={optionBox(picked.includes(o), invalid)}>
              <input type="checkbox" checked={picked.includes(o)} onChange={() => toggle(o)} className="sr-only" />
              {large ? <KeyHint i={i} selected={picked.includes(o)} /> : <CheckBox checked={picked.includes(o)} />}
              <span className={large ? "text-lg" : ""}>{o}</span>
            </label>
          ))}
        </div>
      );
    }

    case "dropdown":
      return (
        <div className="relative">
          <select
            aria-labelledby={labelId}
            aria-invalid={invalid}
            value={(value as string) ?? ""}
            onChange={(e) => onChange(e.target.value || undefined)}
            className={cn(ctl, textSize, "appearance-none pr-10")}
          >
            <option value="">Select an option</option>
            {field.settings.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <ArrowDown aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--f-muted)]" />
        </div>
      );

    case "rating": {
      const n = field.settings.max;
      const current = Number(value ?? 0);
      if (field.settings.style === "stars") {
        return (
          <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-1">
            {Array.from({ length: n }, (_, i) => i + 1).map((v) => (
              <label key={v} className="cursor-pointer rounded-md p-1 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--f-accent-soft)]">
                <input type="radio" name={field.id} checked={current === v} onChange={() => onChange(v)} className="sr-only" />
                <span className="sr-only">
                  {v} of {n}
                </span>
                <Star
                  aria-hidden
                  className={cn(
                    "transition-colors",
                    large ? "size-10" : "size-8",
                    v <= current ? "fill-[var(--f-accent)] text-[var(--f-accent)]" : "text-[var(--f-border)] hover:text-[var(--f-accent)]",
                  )}
                  strokeWidth={1.5}
                />
              </label>
            ))}
          </div>
        );
      }
      return <NumberRow from={1} to={n} field={field} value={value} onChange={onChange} invalid={invalid} labelId={labelId} large={large} />;
    }

    case "scale":
      return (
        <div>
          <NumberRow
            from={field.settings.min}
            to={field.settings.max}
            field={field}
            value={value}
            onChange={onChange}
            invalid={invalid}
            labelId={labelId}
            large={large}
          />
          {(field.settings.minLabel || field.settings.maxLabel) && (
            <div className="mt-2 flex justify-between gap-4 text-sm text-[var(--f-muted)]">
              <span>{field.settings.minLabel}</span>
              <span className="text-right">{field.settings.maxLabel}</span>
            </div>
          )}
        </div>
      );

    case "ranking": {
      const order = (value as string[] | undefined) ?? field.settings.options;
      const touched = value !== undefined;
      const move = (i: number, dir: -1 | 1) => {
        const next = [...order];
        [next[i], next[i + dir]] = [next[i + dir], next[i]];
        onChange(next);
      };
      return (
        <div>
          <ol className="grid gap-2" aria-labelledby={labelId}>
            {order.map((o, i) => (
              <li key={o} className={cn(optionBox(touched, invalid), "cursor-default py-2 pr-2")}>
                <span className="w-5 text-sm font-semibold tabular-nums text-[var(--f-muted)]">{i + 1}</span>
                <span className="flex-1">{o}</span>
                <span className="flex">
                  <RankButton label={`Move ${o} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="size-4" />
                  </RankButton>
                  <RankButton label={`Move ${o} down`} disabled={i === order.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="size-4" />
                  </RankButton>
                </span>
              </li>
            ))}
          </ol>
          {!touched && (
            <button
              type="button"
              onClick={() => onChange([...order])}
              className="mt-2 rounded-sm text-sm text-[var(--f-muted)] underline underline-offset-4 hover:text-[var(--f-fg)]"
            >
              This order is right
            </button>
          )}
        </div>
      );
    }

    case "section":
      return null;
  }
}

function NumberRow({
  from,
  to,
  field,
  value,
  onChange,
  invalid,
  labelId,
  large,
}: { from: number; to: number } & Omit<Props, "onEnter">) {
  const count = to - from + 1;
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, maxWidth: count <= 5 ? "24rem" : undefined }}
    >
      {Array.from({ length: count }, (_, i) => from + i).map((v) => {
        const selected = value === v;
        return (
          <label
            key={v}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-[var(--f-radius)] border font-medium tabular-nums transition-colors",
              large ? "h-14 text-lg" : "h-11",
              "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--f-accent-soft)]",
              selected
                ? "border-[var(--f-accent)] bg-[var(--f-accent)] text-[var(--f-on-accent)]"
                : "border-[var(--f-control-border)] bg-[var(--f-control)] hover:border-[var(--f-accent)]",
              invalid && !selected && "border-red-500",
            )}
          >
            <input type="radio" name={field.id} checked={selected} onChange={() => onChange(v)} className="sr-only" />
            {v}
          </label>
        );
      })}
    </div>
  );
}

function Radio({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-full border-2",
        checked ? "border-[var(--f-accent)]" : "border-[var(--f-border)]",
      )}
    >
      {checked && <span className="size-2 rounded-full bg-[var(--f-accent)]" />}
    </span>
  );
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border-2",
        checked ? "border-[var(--f-accent)] bg-[var(--f-accent)] text-[var(--f-on-accent)]" : "border-[var(--f-border)]",
      )}
    >
      {checked && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}

function RankButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-md text-[var(--f-muted)] hover:bg-[var(--f-accent-soft)] hover:text-[var(--f-fg)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}
