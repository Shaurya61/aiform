import { NextResponse } from "next/server";
import { z } from "zod";
import { embedPending } from "@/lib/ai/embeddings";
import { nextFollowUp } from "@/lib/ai/follow-up";
import { answerFollowUp } from "@/lib/data/follow-ups";
import { getPublishedForm } from "@/lib/data/forms";
import { readFollowUpToken } from "@/lib/follow-up-token";
import { FOLLOW_UP_MAX_LENGTH } from "@/lib/forms/follow-ups";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

const bodySchema = z.object({
  token: z.string().max(300),
  // Absent on the first call, which only asks for a question.
  answer: z.object({ index: z.number().int().min(0).max(1), text: z.string().trim().min(1).max(FOLLOW_UP_MAX_LENGTH) }).optional(),
});

/** Saves a follow-up answer (if given) and returns the next question, or `next: null` when finished. */
export async function POST(request: Request, { params }: { params: { slug: string } }) {
  const blocked = await tooMany([["followUpIp", `${params.slug}:${clientIp()}`]]);
  if (blocked) return blocked;

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  const responseId = readFollowUpToken(body.data.token);
  const form = responseId ? await getPublishedForm(params.slug) : null;
  if (!responseId || !form) return NextResponse.json({ message: "This follow-up has expired." }, { status: 410 });

  const { answer } = body.data;
  if (answer) await answerFollowUp(form.id, responseId, answer.index, answer.text);

  const [next] = await Promise.all([nextFollowUp(form, responseId), answer ? reembed(form.id) : null]);
  return NextResponse.json({ next });
}

async function reembed(formId: string) {
  try {
    if (!(await rateLimit([["embedAppDay", "app"]]))) await embedPending(formId, 20);
  } catch (error) {
    console.error("Embedding after follow-up failed", error); // retried at query time
  }
}
