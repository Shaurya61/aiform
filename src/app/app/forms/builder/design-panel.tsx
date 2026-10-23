"use client";

import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FONTS, THEME_PRESETS, isDark, type Theme } from "@/lib/forms/design";
import { cn } from "@/lib/utils";
import { ColorField, Row } from "./controls";

const FONT_VAR: Record<Theme["font"], string> = {
  sans: "var(--font-sans)",
  serif: "var(--font-serif)",
  rounded: "var(--font-rounded)",
  mono: "var(--font-mono)",
};

export function DesignPanel({ theme, onChange, errors }: { theme: Theme; onChange: (t: Theme) => void; errors: Record<string, string> }) {
  const set = (patch: Partial<Theme>) => onChange({ ...theme, ...patch });
  const activePreset = THEME_PRESETS.find(
    (p) => p.theme.accent === theme.accent && p.theme.background === theme.background && p.theme.font === theme.font && p.theme.radius === theme.radius,
  );

  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-lg font-semibold">Themes</h2>
        <p className="mt-1 text-sm text-muted-foreground">Start from a theme, then fine-tune below.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {THEME_PRESETS.map((p) => {
            const t = { ...theme, ...p.theme };
            const dark = isDark(t.background);
            const selected = activePreset?.name === p.name;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => set(p.theme)}
                aria-pressed={selected}
                className={cn("group overflow-hidden rounded-lg border-2 text-left transition-colors", selected ? "border-foreground" : "border-transparent hover:border-foreground/30")}
              >
                <span className="relative block p-3" style={{ background: t.background, color: dark ? "#F3F4F6" : "#1A1D24", fontFamily: FONT_VAR[t.font] }}>
                  <span className="block text-xl font-semibold leading-none">Aa</span>
                  <span className="mt-3 block h-2 w-3/4 rounded-full opacity-20" style={{ background: dark ? "#fff" : "#000" }} />
                  <span
                    className="mt-3 block h-5 w-14"
                    style={{ background: t.accent, borderRadius: t.radius === "full" ? 999 : t.radius === "md" ? 5 : 0 }}
                  />
                  {selected && (
                    <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-foreground text-background">
                      <Check className="size-3" />
                    </span>
                  )}
                </span>
                <span className="block border-t bg-card px-3 py-2 text-sm font-medium">{p.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-lg font-semibold">Colors</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <ColorField id="accent" label="Accent (buttons, selections)" value={theme.accent} onChange={(accent) => set({ accent })} />
          <ColorField id="background" label="Background" value={theme.background} onChange={(background) => set({ background })} />
        </div>
        <p className="text-xs text-muted-foreground">Text color adjusts automatically so it stays readable on dark backgrounds.</p>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Font</h2>
        <div role="radiogroup" aria-label="Font" className="mt-4 grid grid-cols-2 gap-3">
          {(Object.keys(FONTS) as Theme["font"][]).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={theme.font === f}
              onClick={() => set({ font: f })}
              className={cn(
                "rounded-lg border-2 bg-card p-4 text-left transition-colors",
                theme.font === f ? "border-foreground" : "border-border hover:border-foreground/30",
              )}
            >
              <span className="block text-2xl font-semibold" style={{ fontFamily: FONT_VAR[f] }}>
                {FONTS[f].label}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground" style={{ fontFamily: FONT_VAR[f] }}>
                {FONTS[f].sample}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Corners</h2>
        <div role="radiogroup" aria-label="Corners" className="mt-4 grid grid-cols-3 gap-3">
          {(
            [
              ["none", "Sharp", 0],
              ["md", "Rounded", 8],
              ["full", "Pill", 999],
            ] as const
          ).map(([value, label, r]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme.radius === value}
              onClick={() => set({ radius: value })}
              className={cn(
                "flex flex-col items-center gap-3 rounded-lg border-2 bg-card p-4 text-sm font-medium transition-colors",
                theme.radius === value ? "border-foreground" : "border-border hover:border-foreground/30",
              )}
            >
              <span className="h-7 w-16 border-2 border-foreground/70" style={{ borderRadius: r }} />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Images</h2>
          <p className="mt-1 text-sm text-muted-foreground">Paste a link to an image hosted online (https).</p>
        </div>
        <Row label="Logo" htmlFor="logo" hint="Shown at the top of the form and on the thank-you screen.">
          <Input id="logo" value={theme.logoUrl} onChange={(e) => set({ logoUrl: e.target.value })} placeholder="https://…/logo.png" aria-invalid={Boolean(errors.logoUrl)} />
          {errors.logoUrl && <p className="text-sm text-destructive">{errors.logoUrl}</p>}
        </Row>
        <Row label="Cover image" htmlFor="cover" hint="A wide banner above the title. Around 1600 × 400 works well.">
          <Input id="cover" value={theme.coverUrl} onChange={(e) => set({ coverUrl: e.target.value })} placeholder="https://…/cover.jpg" aria-invalid={Boolean(errors.coverUrl)} />
          {errors.coverUrl && <p className="text-sm text-destructive">{errors.coverUrl}</p>}
        </Row>
      </section>
    </div>
  );
}
