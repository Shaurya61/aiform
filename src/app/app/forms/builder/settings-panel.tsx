"use client";

import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { FormSettings } from "@/lib/forms/design";
import { cn } from "@/lib/utils";
import { Row, Segmented } from "./controls";

function LayoutSketch({ kind }: { kind: "classic" | "focus" }) {
  return (
    <span aria-hidden className="block h-24 rounded-md border bg-background p-3">
      {kind === "classic" ? (
        <span className="flex flex-col gap-1.5">
          <span className="h-2 w-1/2 rounded-full bg-foreground/70" />
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex flex-col gap-1">
              <span className="h-1.5 w-1/3 rounded-full bg-foreground/30" />
              <span className="h-3 w-full rounded-sm border" />
            </span>
          ))}
        </span>
      ) : (
        <span className="flex h-full flex-col justify-center gap-2">
          <span className="h-2.5 w-2/3 rounded-full bg-foreground/70" />
          <span className="h-4 w-full rounded-sm border" />
          <span className="h-3 w-8 rounded-sm bg-foreground/70" />
        </span>
      )}
    </span>
  );
}

export function SettingsPanel({
  settings,
  onChange,
  errors,
}: {
  settings: FormSettings;
  onChange: (s: FormSettings) => void;
  errors: Record<string, string>;
}) {
  const set = (patch: Partial<FormSettings>) => onChange({ ...settings, ...patch });
  const setThanks = (patch: Partial<FormSettings["thankYou"]>) => set({ thankYou: { ...settings.thankYou, ...patch } });

  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-lg font-semibold">Layout</h2>
        <div role="radiogroup" aria-label="Layout" className="mt-4 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["classic", "Classic", "All questions on one page. Section breaks split it into pages."],
              ["focus", "One at a time", "Full-screen, one question per step. Keyboard-friendly and feels conversational."],
            ] as const
          ).map(([value, label, desc]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={settings.layout === value}
              onClick={() => set({ layout: value })}
              className={cn(
                "rounded-lg border-2 bg-card p-4 text-left transition-colors",
                settings.layout === value ? "border-foreground" : "border-border hover:border-foreground/30",
              )}
            >
              <LayoutSketch kind={value} />
              <span className="mt-3 block font-semibold">{label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{desc}</span>
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-5">
          <Switch checked={settings.showProgress} onCheckedChange={(showProgress) => set({ showProgress })} label="Show progress bar" />
          <Row label="Submit button text" htmlFor="submitLabel">
            <Input id="submitLabel" value={settings.submitLabel} onChange={(e) => set({ submitLabel: e.target.value })} maxLength={40} className="max-w-xs" />
          </Row>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">AI follow-up questions</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          After someone submits, AI can ask about a vague long answer. “It’s confusing” gets “Which part?” People can skip it, and it only asks when it’s worth it. Not shown in the preview.
        </p>
        <Segmented
          label="AI follow-up questions"
          value={settings.followUps}
          onChange={(followUps) => set({ followUps })}
          options={[
            { value: 0, label: "Off" },
            { value: 1, label: "Up to 1" },
            { value: 2, label: "Up to 2" },
          ]}
        />
      </section>

      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Thank-you screen</h2>
          <p className="mt-1 text-sm text-muted-foreground">What people see after they submit. Preview it by submitting the preview form.</p>
        </div>
        <Row label="Heading" htmlFor="ty-title">
          <Input id="ty-title" value={settings.thankYou.title} onChange={(e) => setThanks({ title: e.target.value })} maxLength={120} />
        </Row>
        <Row label="Message" htmlFor="ty-message">
          <Textarea id="ty-message" value={settings.thankYou.message} onChange={(e) => setThanks({ message: e.target.value })} rows={3} maxLength={1000} />
        </Row>
        <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
          <Row label="Button text" htmlFor="ty-btn" hint="Optional">
            <Input id="ty-btn" value={settings.thankYou.buttonLabel} onChange={(e) => setThanks({ buttonLabel: e.target.value })} placeholder="e.g. Visit our site" maxLength={40} />
          </Row>
          <Row label="Button link" htmlFor="ty-url" hint="Where the button takes people.">
            <Input
              id="ty-url"
              value={settings.thankYou.buttonUrl}
              onChange={(e) => setThanks({ buttonUrl: e.target.value })}
              placeholder="https://"
              aria-invalid={Boolean(errors.buttonUrl)}
            />
            {errors.buttonUrl && <p className="text-sm text-destructive">{errors.buttonUrl}</p>}
          </Row>
        </div>
      </section>
    </div>
  );
}
