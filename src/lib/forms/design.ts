import type { CSSProperties } from "react";
import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a hex color like #1A1D24");
const imageUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Use an https:// image link")
  .default("");

export const FONTS = {
  sans: { label: "Modern", sample: "Clean and neutral" },
  serif: { label: "Classic", sample: "Editorial and warm" },
  rounded: { label: "Friendly", sample: "Soft and approachable" },
  mono: { label: "Technical", sample: "Precise and developer-y" },
} as const;

// Controls (buttons, inputs, options) vs. larger boxes (cards, panels).
const CONTROL_RADII = { none: "0px", md: "8px", full: "999px" } as const;
const BOX_RADII = { none: "0px", md: "12px", full: "20px" } as const;

export const themeSchema = z.object({
  accent: hex.default("#1A1D24"),
  background: hex.default("#FAFAFB"),
  font: z.enum(["sans", "serif", "rounded", "mono"]).default("sans"),
  radius: z.enum(["none", "md", "full"]).default("md"),
  logoUrl: imageUrl,
  coverUrl: imageUrl,
});

export type Theme = z.infer<typeof themeSchema>;

export const formSettingsSchema = z.object({
  layout: z.enum(["classic", "focus"]).default("classic"),
  showProgress: z.boolean().default(true),
  submitLabel: z.string().trim().min(1).max(40).default("Submit"),
  thankYou: z
    .object({
      title: z.string().trim().min(1).max(120).default("Thanks, your response was sent."),
      message: z.string().trim().max(1000).default("You can close this page."),
      buttonLabel: z.string().trim().max(40).default(""),
      buttonUrl: z
        .string()
        .trim()
        .max(2000)
        .refine((v) => v === "" || /^https?:\/\//i.test(v), "Use a full link starting with https://")
        .default(""),
    })
    .default({}),
});

export type FormSettings = z.infer<typeof formSettingsSchema>;

export const defaultTheme = themeSchema.parse({});
export const defaultFormSettings = formSettingsSchema.parse({});

export const THEME_PRESETS: { name: string; theme: Partial<Theme> }[] = [
  { name: "Paper", theme: { accent: "#1A1D24", background: "#FAFAFB", font: "sans", radius: "md" } },
  { name: "Midnight", theme: { accent: "#8AB4FF", background: "#0F1420", font: "sans", radius: "md" } },
  { name: "Forest", theme: { accent: "#1F6F4A", background: "#F2F6F1", font: "serif", radius: "md" } },
  { name: "Sunset", theme: { accent: "#E0552D", background: "#FFF6EF", font: "rounded", radius: "full" } },
  { name: "Ocean", theme: { accent: "#0E6BA8", background: "#EEF6FB", font: "rounded", radius: "md" } },
  { name: "Terminal", theme: { accent: "#3DDC84", background: "#0B0F0C", font: "mono", radius: "none" } },
  { name: "Grape", theme: { accent: "#6D3FD6", background: "#F6F3FD", font: "sans", radius: "full" } },
  { name: "Newsprint", theme: { accent: "#B3261E", background: "#FFFFFF", font: "serif", radius: "none" } },
];

// ---------------------------------------------------------------------------
// Color helpers: derive readable text and surface colors from the two picks.

function rgb(hexColor: string) {
  const n = parseInt(hexColor.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

function luminance(hexColor: string) {
  const [r, g, b] = rgb(hexColor).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isDark = (hexColor: string) => luminance(hexColor) < 0.25;

function mix(a: string, b: string, t: number) {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${c(ar, br)} ${c(ag, bg)} ${c(ab, bb)})`;
}

/** CSS custom properties applied to the public form's root element. */
export function themeVars(theme: Theme): CSSProperties {
  const dark = isDark(theme.background);
  const fg = dark ? "#F3F4F6" : "#1A1D24";
  const onAccent = isDark(theme.accent) ? "#FFFFFF" : "#111111";
  return {
    "--f-bg": theme.background,
    "--f-fg": fg,
    "--f-muted": mix(fg, theme.background, 0.42),
    "--f-surface": dark ? mix(theme.background, "#FFFFFF", 0.06) : "#FFFFFF",
    "--f-border": mix(fg, theme.background, 0.82),
    "--f-accent": theme.accent,
    "--f-on-accent": onAccent,
    "--f-accent-soft": mix(theme.accent, theme.background, 0.88),
    "--f-radius": CONTROL_RADII[theme.radius],
    "--f-radius-box": BOX_RADII[theme.radius],
    "--f-font": `var(--font-${theme.font})`,
  } as CSSProperties;
}
