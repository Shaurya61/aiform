export type Sentiment = "positive" | "negative" | "neutral" | "mixed";

export type Insight = {
  title: string;
  detail: string;
  sentiment: Sentiment;
  /** Percentage of responses on this theme. Counted when `count` is set; an AI estimate in insights saved before theme tagging. */
  share: number;
  count?: number;
  quotes: string[];
};

export type Insights = {
  summary: string;
  themes: Insight[];
  suggestions: string[];
};

/** Snapshot saved on the form. The Insights tab shows live theme numbers; the dashboard shows these. */
export type StoredInsights = { generatedAt: string; responseCount: number; data: Insights };

export type ThemeStat = Insight & {
  id: string;
  count: number;
  /** Responses on this theme in the last 7 days and the 7 before. */
  thisWeek: number;
  lastWeek: number;
};

/** Theme numbers counted in SQL. Shares are of `tagged`, the responses sorted so far. */
export type ThemeReport = {
  total: number;
  tagged: number;
  /** Sorted responses that fit no theme. */
  unmatched: number;
  thisWeek: number;
  lastWeek: number;
  themes: ThemeStat[];
};
