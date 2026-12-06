import type { CSSProperties } from "react";
import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a hex color like #1A1D24");
const imageUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Use an https:// image link")
  .default("");

const optionalHex = z.union([z.literal(""), hex]).default("");

export const FONTS = {
  sans: { label: "Modern", sample: "Clean and neutral" },
  serif: { label: "Classic", sample: "Editorial and warm" },
  rounded: { label: "Friendly", sample: "Soft and approachable" },
  mono: { label: "Technical", sample: "Precise and developer-y" },
  geometric: { label: "Geometric", sample: "Crisp and contemporary" },
  elegant: { label: "Elegant", sample: "Refined and high-contrast" },
  condensed: { label: "Bold", sample: "Tall and attention-grabbing" },
  handwritten: { label: "Handwritten", sample: "Personal and casual" },
} as const;

const FONT_KEYS = Object.keys(FONTS) as [keyof typeof FONTS, ...(keyof typeof FONTS)[]];

// Controls (buttons, inputs, options) vs. larger boxes (cards, panels).
export const CONTROL_RADII = { none: "0px", sm: "4px", md: "8px", lg: "14px", full: "999px" } as const;
const BOX_RADII = { none: "0px", sm: "6px", md: "12px", lg: "18px", full: "20px" } as const;

/** Multiple-choice design options: the schema, the Design tab and the AI's rules all come from here. */
export const DESIGN_CHOICES = {
  radius: { label: "Corners", choices: { none: "Sharp", sm: "Slight", md: "Rounded", lg: "Soft", full: "Pill" } },
  textSize: { label: "Size", choices: { sm: "Small", md: "Medium", lg: "Large" } },
  align: { label: "Alignment", choices: { left: "Left", center: "Center" } },
  width: { label: "Form width", choices: { narrow: "Narrow", md: "Medium", wide: "Wide" } },
  spacing: { label: "Spacing", choices: { compact: "Compact", md: "Normal", airy: "Airy" } },
  container: { label: "Container", choices: { none: "None", card: "Card" } },
  inputStyle: { label: "Answer fields", choices: { outline: "Outlined", filled: "Filled", underline: "Underlined" } },
  buttonStyle: { label: "Button style", choices: { solid: "Solid", outline: "Outline", soft: "Soft" } },
  buttonWidth: { label: "Button width", choices: { auto: "Fit text", full: "Full width" } },
  pattern: { label: "Background style", choices: { none: "Plain", gradient: "Gradient", dots: "Dots", grid: "Grid" } },
  backgroundFade: { label: "Image fade", choices: { light: "Light", medium: "Medium", strong: "Strong" } },
  logoSize: { label: "Logo size", choices: { sm: "Small", md: "Medium", lg: "Large" } },
  logoBackdrop: { label: "Logo backing", choices: { none: "None", card: "White card" } },
  coverStyle: { label: "Cover style", choices: { inline: "Inside form", banner: "Full width" } },
} as const;

export type DesignChoice = keyof typeof DESIGN_CHOICES;

const choice = <K extends DesignChoice>(key: K) => {
  type V = Extract<keyof (typeof DESIGN_CHOICES)[K]["choices"], string>;
  return z.enum(Object.keys(DESIGN_CHOICES[key].choices) as [V, ...V[]]);
};

// Every key has a default, so forms saved before an option existed keep their look.
export const themeSchema = z.object({
  accent: hex.default("#1A1D24"),
  background: hex.default("#FAFAFB"),
  /** Empty colors are worked out from the two above. */
  textColor: optionalHex,
  surfaceColor: optionalHex,
  gradientColor: optionalHex,
  font: z.enum(FONT_KEYS).default("sans"),
  headingFont: z.enum(["match", ...FONT_KEYS]).default("match"),
  radius: choice("radius").default("md"),
  textSize: choice("textSize").default("md"),
  align: choice("align").default("left"),
  width: choice("width").default("md"),
  spacing: choice("spacing").default("md"),
  container: choice("container").default("none"),
  inputStyle: choice("inputStyle").default("outline"),
  buttonStyle: choice("buttonStyle").default("solid"),
  buttonWidth: choice("buttonWidth").default("auto"),
  pattern: choice("pattern").default("none"),
  backgroundUrl: imageUrl,
  backgroundFade: choice("backgroundFade").default("medium"),
  logoUrl: imageUrl,
  logoSize: choice("logoSize").default("md"),
  /** "card" sets the logo on white, for dark logos on dark backgrounds. */
  logoBackdrop: choice("logoBackdrop").default("none"),
  coverUrl: imageUrl,
  coverStyle: choice("coverStyle").default("inline"),
});

export type Theme = z.infer<typeof themeSchema>;

export const formSettingsSchema = z.object({
  layout: z.enum(["classic", "focus"]).default("classic"),
  showProgress: z.boolean().default(true),
  submitLabel: z.string().trim().min(1).max(40).default("Submit"),
  /** Most AI follow-up questions asked after submitting; 0 turns them off. */
  followUps: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(0),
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

// Presets set every one of these, so nothing lingers from the previous look.
const PRESET_BASE = {
  textColor: "",
  surfaceColor: "",
  gradientColor: "",
  headingFont: "match",
  container: "none",
  inputStyle: "outline",
  buttonStyle: "solid",
  pattern: "none",
} satisfies Partial<Theme>;

type PresetLook = Pick<Theme, "accent" | "background" | "font" | "radius"> & Partial<Theme>;

const PRESETS: { name: string; theme: PresetLook }[] = [
  { name: "Paper", theme: { accent: "#1A1D24", background: "#FAFAFB", font: "sans", radius: "md" } },
  { name: "Midnight", theme: { accent: "#8AB4FF", background: "#0F1420", font: "sans", radius: "md" } },
  { name: "Forest", theme: { accent: "#1F6F4A", background: "#F2F6F1", font: "serif", radius: "md" } },
  { name: "Sunset", theme: { accent: "#E0552D", background: "#FFF6EF", font: "rounded", radius: "full" } },
  { name: "Ocean", theme: { accent: "#0E6BA8", background: "#EEF6FB", font: "rounded", radius: "md" } },
  { name: "Terminal", theme: { accent: "#3DDC84", background: "#0B0F0C", font: "mono", radius: "none" } },
  { name: "Grape", theme: { accent: "#6D3FD6", background: "#F6F3FD", font: "sans", radius: "full" } },
  { name: "Newsprint", theme: { accent: "#B3261E", background: "#FFFFFF", font: "serif", radius: "none" } },
  { name: "Boutique", theme: { accent: "#7A5C3E", background: "#F7F2EA", font: "serif", headingFont: "elegant", radius: "none", inputStyle: "underline" } },
  { name: "Aurora", theme: { accent: "#A78BFA", background: "#111827", font: "geometric", radius: "lg", pattern: "gradient", gradientColor: "#3B1F5B", inputStyle: "filled" } },
  { name: "Studio", theme: { accent: "#2B50E8", background: "#E9EDF7", font: "geometric", radius: "lg", container: "card", inputStyle: "filled" } },
  { name: "Poster", theme: { accent: "#111111", background: "#FFD84D", font: "sans", headingFont: "condensed", radius: "none" } },
  { name: "Blossom", theme: { accent: "#C2376B", background: "#FFF1F5", font: "rounded", radius: "full", pattern: "gradient", gradientColor: "#FFE3D3" } },
  { name: "Notebook", theme: { accent: "#2F5FA8", background: "#FCFAF3", font: "rounded", headingFont: "handwritten", radius: "lg", pattern: "grid" } },
  { name: "Slate", theme: { accent: "#E7E9EE", background: "#23272F", font: "sans", radius: "sm", inputStyle: "filled", buttonStyle: "outline" } },
  { name: "Mint", theme: { accent: "#0B7A66", background: "#E6F5F0", font: "geometric", radius: "lg", container: "card", pattern: "dots" } },
];

export const THEME_PRESETS = PRESETS.map((p) => ({ name: p.name, theme: { ...PRESET_BASE, ...p.theme } as Partial<Theme> & PresetLook }));

/** The Design tab's rules in words, for every AI prompt that touches a form's look. */
export const DESIGN_RULES = `Design rules (the only things about the look that can change):
- preset: ${PRESETS.map((p) => `${p.name} (${Object.entries(p.theme).map(([k, v]) => `${k} ${v}`).join(", ")})`).join("; ")}.
- Prefer a preset when one fits the mood; use custom colors when the request names colors or a brand.
- accent (buttons, selections) and background are 6-digit hex colors like #1A1D24. Keep the accent clearly visible against the background.
- textColor, surfaceColor (answer fields, cards) and gradientColor (second color for pattern "gradient") are hex too, or empty to work them out automatically. Leave them automatic unless asked. Text must stay readable (4.5:1) on every color behind it.
- font and headingFont: ${Object.entries(FONTS).map(([k, f]) => `${k} (${f.sample.toLowerCase()})`).join(", ")}. headingFont can also be "match".
${Object.entries(DESIGN_CHOICES).map(([k, c]) => `- ${k} (${c.label.toLowerCase()}): ${Object.entries(c.choices).map(([v, l]) => `${v} = ${l.toLowerCase()}`).join(", ")}.`).join("\n")}
- logoUrl, coverUrl and backgroundUrl need an https:// link given by the user. Never make one up.
- Anything else (custom CSS, other fonts, animations) isn't available: say so and use the closest option.`;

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

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const autoText = (background: string) => (isDark(background) ? "#F3F4F6" : "#1A1D24");

/** True when custom colors make the text hard to read (under WCAG AA). */
export function hasLowContrast(theme: Theme) {
  const text = theme.textColor || autoText(theme.background);
  const behind = [theme.background, theme.surfaceColor, theme.pattern === "gradient" ? theme.gradientColor : ""].filter(Boolean);
  return behind.some((c) => contrast(text, c) < 4.5);
}

const WIDTHS = { narrow: "34rem", md: "42rem", wide: "54rem" };
const ZOOM = { sm: 0.9, md: 1, lg: 1.12 };
const GAPS = { compact: "1.5rem", md: "2.5rem", airy: "4rem" };

function backgroundPattern(theme: Theme, line: string): CSSProperties {
  switch (theme.pattern) {
    case "gradient":
      return { backgroundImage: `linear-gradient(160deg, ${theme.background}, ${theme.gradientColor || mix(theme.accent, theme.background, 0.75)})` };
    case "dots":
      return { backgroundImage: `radial-gradient(${line} 1.2px, transparent 1.2px)`, backgroundSize: "20px 20px" };
    case "grid":
      return { backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`, backgroundSize: "28px 28px" };
    default:
      return {};
  }
}

/** Styles for the public form's root element: CSS custom properties plus the background. */
export function themeVars(theme: Theme): CSSProperties {
  const dark = isDark(theme.background);
  const fg = theme.textColor || autoText(theme.background);
  const onAccent = isDark(theme.accent) ? "#FFFFFF" : "#111111";
  const surface = theme.surfaceColor || (dark ? mix(theme.background, "#FFFFFF", 0.06) : "#FFFFFF");
  const border = mix(fg, theme.background, 0.82);
  const soft = mix(theme.accent, theme.background, 0.88);
  const filled = theme.inputStyle === "filled";
  const button = {
    solid: [theme.accent, onAccent, theme.accent],
    outline: ["transparent", fg, theme.accent],
    soft: [mix(theme.accent, theme.background, 0.8), fg, "transparent"],
  }[theme.buttonStyle];
  return {
    ...backgroundPattern(theme, mix(fg, theme.background, 0.9)),
    "--f-bg": theme.background,
    "--f-fg": fg,
    "--f-muted": mix(fg, theme.background, 0.42),
    "--f-surface": surface,
    "--f-border": border,
    "--f-control": filled ? theme.surfaceColor || mix(fg, theme.background, 0.93) : surface,
    "--f-control-border": filled ? "transparent" : border,
    "--f-accent": theme.accent,
    "--f-on-accent": onAccent,
    "--f-accent-soft": soft,
    "--f-btn-bg": button[0],
    "--f-btn-fg": button[1],
    "--f-btn-border": button[2],
    "--f-radius": CONTROL_RADII[theme.radius],
    "--f-radius-box": BOX_RADII[theme.radius],
    "--f-font": `var(--font-${theme.font})`,
    "--f-heading": `var(--font-${theme.headingFont === "match" ? theme.font : theme.headingFont})`,
    "--f-width": WIDTHS[theme.width],
    "--f-zoom": ZOOM[theme.textSize],
    "--f-gap": GAPS[theme.spacing],
  } as CSSProperties;
}
