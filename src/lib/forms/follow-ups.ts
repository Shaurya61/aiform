/** One AI follow-up question, stored on the response. `answer` is null until (unless) it's answered. */
export type FollowUp = { question: string; answer: string | null };

export const FOLLOW_UP_MAX_LENGTH = 2000;

export const answeredFollowUps = (list: FollowUp[]) => list.filter((f): f is { question: string; answer: string } => Boolean(f.answer));
