export type Citation = { n: number; responseId: string; submittedAt: string; content: string; quote: string };
export type AnswerPoint = { text: string; cites: number[] };
export type AskResult = { lead: string; points: AnswerPoint[]; citations: Citation[]; searched: number; total: number };
