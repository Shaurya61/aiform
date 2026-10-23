export type Insight = {
  title: string;
  detail: string;
  sentiment: "positive" | "negative" | "neutral" | "mixed";
  /** Rough share of responses that mention this theme, 0–100. */
  share: number;
  quotes: string[];
};

export type Insights = {
  summary: string;
  themes: Insight[];
  suggestions: string[];
};

export type StoredInsights = { generatedAt: string; responseCount: number; data: Insights };
