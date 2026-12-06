"use client";

import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CONTROL_RADII, DESIGN_CHOICES, FONTS, THEME_PRESETS, hasLowContrast, isDark, type DesignChoice, type Theme } from "@/lib/forms/design";
import { cn } from "@/lib/utils";
import { ColorField, OptionalColorField, Row, Segmented } from "./controls";

const fontVar = (f: Theme["font"]) => `var(--font-${f})`;

export function DesignPanel({ theme, onChange, errors }: { theme: Theme; onChange: (t: Theme) => void; errors: Record<string, string> }) {
  const set = (patch: Partial<Theme>) => onChange({ ...theme, ...patch });
  const activePreset = THEME_PRESETS.find((p) => (Object.keys(p.theme) as (keyof Theme)[]).every((k) => p.theme[k] === theme[k]));

  const pick = (key: DesignChoice, hint?: string) => (
    <Row label={DESIGN_CHOICES[key].label} hint={hint}>
      <div>
        <Segmented<string>
          label={DESIGN_CHOICES[key].label}
          value={theme[key]}
          options={Object.entries(DESIGN_CHOICES[key].choices).map(([value, label]) => ({ value, label }))}
          onChange={(v) => set({ [key]: v } as Partial<Theme>)}
        />
      </div>
    </Row>
  );

  const image = (key: "logoUrl" | "coverUrl" | "backgroundUrl", id: string, label: string, hint: string, placeholder: string) => (
    <Row label={label} htmlFor={id} hint={hint}>
      <Input id={id} value={theme[key]} onChange={(e) => set({ [key]: e.target.value })} placeholder={placeholder} aria-invalid={Boolean(errors[key])} />
      {errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>}
    </Row>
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
                <span className="relative block p-3" style={{ background: t.background, color: dark ? "#F3F4F6" : "#1A1D24", fontFamily: fontVar(t.font), ...(t.pattern === "gradient" && t.gradientColor ? { backgroundImage: `linear-gradient(160deg, ${t.background}, ${t.gradientColor})` } : {}) }}>
                  <span className="block text-xl font-semibold leading-none" style={{ fontFamily: fontVar(t.headingFont === "match" ? t.font : t.headingFont) }}>Aa</span>
                  <span className="mt-3 block h-2 w-3/4 rounded-full opacity-20" style={{ background: dark ? "#fff" : "#000" }} />
                  <span
                    className="mt-3 block h-5 w-14"
                    style={{ ...(t.buttonStyle === "outline" ? { border: `1px solid ${t.accent}` } : { background: t.accent }), borderRadius: CONTROL_RADII[t.radius] }}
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
          <OptionalColorField id="textColor" label="Text" value={theme.textColor} fallback={isDark(theme.background) ? "#F3F4F6" : "#1A1D24"} onChange={(textColor) => set({ textColor })} />
          <OptionalColorField id="surfaceColor" label="Answer fields and cards" value={theme.surfaceColor} fallback={isDark(theme.background) ? "#1F2430" : "#FFFFFF"} onChange={(surfaceColor) => set({ surfaceColor })} />
        </div>
        {hasLowContrast(theme) ? (
          <p role="status" className="text-sm text-destructive">
            The text may be hard to read on these colors. Try a stronger contrast, or set the text back to automatic.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Automatic colors adjust so text stays readable on any background.</p>
        )}
      </section>

      <section className="space-y-5">
        <h2 className="text-lg font-semibold">Background</h2>
        {pick("pattern")}
        {theme.pattern === "gradient" && (
          <OptionalColorField id="gradientColor" label="Gradient fades to" value={theme.gradientColor} fallback={theme.background} onChange={(gradientColor) => set({ gradientColor })} />
        )}
        {image("backgroundUrl", "backgroundUrl", "Background image", "Paste an https image link. It fills the screen behind the form.", "https://…/photo.jpg")}
        {theme.backgroundUrl && pick("backgroundFade", "How much of the background color covers the image.")}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Typography</h2>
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
              <span className="block text-2xl font-semibold" style={{ fontFamily: fontVar(f) }}>
                {FONTS[f].label}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground" style={{ fontFamily: fontVar(f) }}>
                {FONTS[f].sample}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-5">
          <Row label="Heading font" htmlFor="headingFont">
            <select
              id="headingFont"
              value={theme.headingFont}
              onChange={(e) => set({ headingFont: e.target.value as Theme["headingFont"] })}
              className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
            >
              <option value="match">Same as text</option>
              {Object.entries(FONTS).map(([value, f]) => (
                <option key={value} value={value}>
                  {f.label}
                </option>
              ))}
            </select>
          </Row>
          {pick("textSize")}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-lg font-semibold">Layout</h2>
        {pick("align")}
        {pick("width")}
        {pick("spacing", "Space between questions when they share a page.")}
        {pick("container", "Puts the form on a raised card.")}
      </section>

      <section className="space-y-5">
        <h2 className="text-lg font-semibold">Fields and buttons</h2>
        {pick("radius")}
        {pick("inputStyle")}
        {pick("buttonStyle")}
        {pick("buttonWidth")}
      </section>

      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">Logo and cover</h2>
          <p className="mt-1 text-sm text-muted-foreground">Paste a link to an image hosted online (https).</p>
        </div>
        {image("logoUrl", "logo", "Logo", "Shown at the top of every screen, lined up with your questions. A transparent PNG or SVG looks best.", "https://…/logo.png")}
        {theme.logoUrl && pick("logoSize")}
        {theme.logoUrl && pick("logoBackdrop", "Use a white card if your logo is hard to see on the background.")}
        {image("coverUrl", "cover", "Cover image", "A wide banner above the title. Around 1600 × 400 works well.", "https://…/cover.jpg")}
        {theme.coverUrl && pick("coverStyle")}
      </section>
    </div>
  );
}
