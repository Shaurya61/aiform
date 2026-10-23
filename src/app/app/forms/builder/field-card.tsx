"use client";

import { ArrowDown, ArrowUp, Copy, Plus, Trash2, X } from "lucide-react";
import { FIELD_ICONS } from "@/components/field-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FIELD_GROUPS, FIELD_META, FIELD_TYPES, defaultSettings, hasOptions, type FieldInput, type FieldType } from "@/lib/forms/fields";
import { cn } from "@/lib/utils";
import { NumberInput, Row, Segmented } from "./controls";

export type Draft = FieldInput & { key: string };

type Props = {
  field: Draft;
  number: number | null;
  active: boolean;
  invalid: boolean;
  first: boolean;
  last: boolean;
  onActivate: () => void;
  onChange: (next: Draft) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
};

/** Changing type keeps the shared parts and carries options across choice types. */
export function changeType(field: Draft, type: FieldType): Draft {
  const settings = defaultSettings(type) as Record<string, unknown>;
  if (hasOptions(type) && hasOptions(field.type)) settings.options = (field.settings as { options: string[] }).options;
  return { ...field, type, settings, required: type === "section" ? false : field.required } as Draft;
}

export function FieldCard({ field, number, active, invalid, first, last, onActivate, onChange, onMove, onDuplicate, onRemove }: Props) {
  const Icon = FIELD_ICONS[field.type];
  const meta = FIELD_META[field.type];
  const isSection = field.type === "section";
  const set = (patch: Partial<FieldInput>) => onChange({ ...field, ...patch } as Draft);
  const setSettings = (patch: Record<string, unknown>) => onChange({ ...field, settings: { ...field.settings, ...patch } } as Draft);

  if (!active) {
    return (
      <li>
        <button
          type="button"
          onClick={onActivate}
          className={cn(
            "group flex w-full items-center gap-3 rounded-lg border bg-card px-4 py-3 text-left transition-colors hover:border-foreground/30",
            isSection && "border-dashed bg-transparent",
            invalid && "border-destructive",
          )}
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted">
            <Icon className="size-3.5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate font-medium", !field.label && "text-muted-foreground")}>
              {number !== null && <span className="mr-1.5 text-muted-foreground">{number}.</span>}
              {field.label || (isSection ? "Untitled section" : "Untitled question")}
              {field.required && <span className="ml-1 text-muted-foreground">*</span>}
            </span>
            <span className="block text-xs text-muted-foreground">{isSection ? "New page starts here" : meta.label}</span>
          </span>
          {invalid && <span className="text-xs font-medium text-destructive">Needs attention</span>}
        </button>
      </li>
    );
  }

  return (
    <li className={cn("rounded-lg border-2 border-foreground bg-card shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)]", invalid && "border-destructive")}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <label className="relative flex items-center">
          <span className="sr-only">Field type</span>
          <Icon className="pointer-events-none absolute left-2.5 size-4" aria-hidden />
          <select
            value={field.type}
            onChange={(e) => onChange(changeType(field, e.target.value as FieldType))}
            className="h-9 appearance-none rounded-md border border-input bg-card pl-8 pr-8 text-sm font-medium hover:border-foreground/30 focus-visible:border-foreground"
          >
            {FIELD_GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {FIELD_TYPES.filter((t) => FIELD_META[t].group === g).map((t) => (
                  <option key={t} value={t}>
                    {FIELD_META[t].label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute right-2.5 size-3 text-muted-foreground">
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </label>
        <div className="flex">
          <IconButton label="Move up" disabled={first} onClick={() => onMove(-1)}>
            <ArrowUp />
          </IconButton>
          <IconButton label="Move down" disabled={last} onClick={() => onMove(1)}>
            <ArrowDown />
          </IconButton>
          <IconButton label="Duplicate" onClick={onDuplicate}>
            <Copy />
          </IconButton>
          <IconButton label="Delete" onClick={onRemove} className="hover:text-destructive">
            <Trash2 />
          </IconButton>
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        <Row label={isSection ? "Section title" : "Question"} htmlFor={`${field.key}-label`}>
          <Input
            id={`${field.key}-label`}
            data-field-label
            autoFocus
            value={field.label}
            onChange={(e) => set({ label: e.target.value })}
            placeholder={isSection ? "e.g. About your experience" : "e.g. What’s your name?"}
            maxLength={300}
            aria-invalid={invalid && !field.label.trim() && !isSection}
            className="text-base font-medium"
          />
        </Row>
        <Row label="Description" hint={isSection ? "Shown at the top of this page." : "Optional help text under the question."} htmlFor={`${field.key}-desc`}>
          <Textarea
            id={`${field.key}-desc`}
            value={field.description}
            onChange={(e) => set({ description: e.target.value })}
            rows={2}
            maxLength={1000}
            className="min-h-[60px]"
          />
        </Row>

        <TypeSettings field={field} setSettings={setSettings} />

        {!isSection && (
          <div className="flex items-center justify-between border-t pt-4">
            <Switch checked={field.required} onCheckedChange={(required) => set({ required })} label="Required" />
            <span className="text-xs text-muted-foreground">{meta.hint}</span>
          </div>
        )}
      </div>
    </li>
  );
}

function TypeSettings({ field, setSettings }: { field: Draft; setSettings: (p: Record<string, unknown>) => void }) {
  const k = field.key;
  switch (field.type) {
    case "short_text":
    case "long_text":
      return (
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <Row label="Placeholder" htmlFor={`${k}-ph`}>
            <Input id={`${k}-ph`} value={field.settings.placeholder} onChange={(e) => setSettings({ placeholder: e.target.value })} maxLength={200} />
          </Row>
          <Row label="Max characters" htmlFor={`${k}-max`}>
            <NumberInput id={`${k}-max`} value={field.settings.maxLength} min={1} onChange={(v) => setSettings({ maxLength: v ?? (field.type === "short_text" ? 300 : 5000) })} />
          </Row>
        </div>
      );
    case "email":
    case "phone":
    case "url":
      return (
        <Row label="Placeholder" htmlFor={`${k}-ph`}>
          <Input id={`${k}-ph`} value={field.settings.placeholder} onChange={(e) => setSettings({ placeholder: e.target.value })} maxLength={200} />
        </Row>
      );
    case "number":
      return (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Row label="Minimum" htmlFor={`${k}-min`}>
            <NumberInput id={`${k}-min`} value={field.settings.min} onChange={(min) => setSettings({ min })} placeholder="None" />
          </Row>
          <Row label="Maximum" htmlFor={`${k}-max`}>
            <NumberInput id={`${k}-max`} value={field.settings.max} onChange={(max) => setSettings({ max })} placeholder="None" />
          </Row>
          <Row label="Placeholder" htmlFor={`${k}-ph`}>
            <Input id={`${k}-ph`} value={field.settings.placeholder} onChange={(e) => setSettings({ placeholder: e.target.value })} />
          </Row>
        </div>
      );
    case "rating":
      return (
        <div className="flex flex-wrap gap-6">
          <Row label="Out of">
            <Segmented label="Out of" value={field.settings.max} onChange={(max) => setSettings({ max })} options={[{ value: 5, label: "5" }, { value: 10, label: "10" }]} />
          </Row>
          <Row label="Style">
            <Segmented
              label="Style"
              value={field.settings.style}
              onChange={(style) => setSettings({ style })}
              options={[
                { value: "stars", label: "Stars" },
                { value: "numbers", label: "Numbers" },
              ]}
            />
          </Row>
        </div>
      );
    case "scale": {
      const range = `${field.settings.min}-${field.settings.max}`;
      return (
        <div className="space-y-4">
          <Row label="Range">
            <Segmented
              label="Range"
              value={range}
              onChange={(r) => {
                const [min, max] = r.split("-").map(Number);
                setSettings({ min, max });
              }}
              options={[
                { value: "0-10", label: "0–10 (NPS)" },
                { value: "1-5", label: "1–5" },
                { value: "1-7", label: "1–7" },
                { value: "1-10", label: "1–10" },
              ]}
            />
          </Row>
          <div className="grid gap-4 sm:grid-cols-2">
            <Row label="Low end label" htmlFor={`${k}-lo`}>
              <Input id={`${k}-lo`} value={field.settings.minLabel} onChange={(e) => setSettings({ minLabel: e.target.value })} placeholder="e.g. Not likely" maxLength={60} />
            </Row>
            <Row label="High end label" htmlFor={`${k}-hi`}>
              <Input id={`${k}-hi`} value={field.settings.maxLabel} onChange={(e) => setSettings({ maxLabel: e.target.value })} placeholder="e.g. Very likely" maxLength={60} />
            </Row>
          </div>
        </div>
      );
    }
    case "single_choice":
    case "multi_choice":
    case "dropdown":
    case "ranking":
      return (
        <div className="space-y-4">
          <OptionsEditor fieldKey={k} options={field.settings.options} onChange={(options) => setSettings({ options })} type={field.type} />
          {field.type === "multi_choice" && (
            <Row label="Maximum selections" hint="Leave empty to allow any number." htmlFor={`${k}-maxsel`}>
              <div className="w-32">
                <NumberInput id={`${k}-maxsel`} value={field.settings.maxSelections} min={1} onChange={(maxSelections) => setSettings({ maxSelections })} placeholder="Any" />
              </div>
            </Row>
          )}
        </div>
      );
    default:
      return null;
  }
}

function OptionsEditor({ fieldKey, options, onChange, type }: { fieldKey: string; options: string[]; onChange: (o: string[]) => void; type: FieldType }) {
  const focusOption = (i: number) => requestAnimationFrame(() => document.getElementById(`${fieldKey}-opt-${i}`)?.focus());
  const marker = type === "multi_choice" ? "rounded-[3px]" : type === "single_choice" ? "rounded-full" : "";

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">{type === "ranking" ? "Items to rank" : "Options"}</legend>
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          {type === "ranking" || type === "dropdown" ? (
            <span className="w-4 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
          ) : (
            <span aria-hidden className={cn("size-3.5 shrink-0 border border-input", marker)} />
          )}
          <Input
            id={`${fieldKey}-opt-${i}`}
            aria-label={`Option ${i + 1}`}
            value={o}
            onChange={(e) => onChange(options.map((x, j) => (j === i ? e.target.value : x)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (options.length < 50) {
                  onChange([...options.slice(0, i + 1), "", ...options.slice(i + 1)]);
                  focusOption(i + 1);
                }
              } else if (e.key === "Backspace" && o === "" && options.length > 2) {
                e.preventDefault();
                onChange(options.filter((_, j) => j !== i));
                focusOption(Math.max(0, i - 1));
              }
            }}
            onPaste={(e) => {
              // Paste a list (one per line) to add many options at once.
              const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
              if (lines.length > 1) {
                e.preventDefault();
                onChange([...options.slice(0, i), ...lines, ...options.slice(i + 1)].slice(0, 50));
              }
            }}
            placeholder={`Option ${i + 1}`}
            maxLength={200}
            className="h-9"
          />
          <IconButton label={`Remove option ${i + 1}`} disabled={options.length <= 2} onClick={() => onChange(options.filter((_, j) => j !== i))}>
            <X />
          </IconButton>
        </div>
      ))}
      <div className="flex items-center gap-3 pl-6">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3"
          disabled={options.length >= 50}
          onClick={() => {
            onChange([...options, ""]);
            focusOption(options.length);
          }}
        >
          <Plus />
          Add option
        </Button>
        <span className="text-xs text-muted-foreground">Tip: paste a list to add many at once</span>
      </div>
    </fieldset>
  );
}

function IconButton({ label, children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} className={cn("size-8", className)} {...props}>
      {children}
    </Button>
  );
}
