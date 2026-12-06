import { NextResponse } from "next/server";
import { embedPending } from "@/lib/ai/embeddings";
import { SubmissionError, submitResponse } from "@/lib/data/responses";
import { followUpToken } from "@/lib/follow-up-token";
import { clientIp, rateLimit, waitText } from "@/lib/rate-limit";

export async function POST(request: Request, { params }: { params: { slug: string } }) {
  const blocked = await rateLimit([
    ["submitIp", `${params.slug}:${clientIp()}`],
    ["submitForm", params.slug],
  ]);
  if (blocked) {
    return NextResponse.json(
      { message: `This form is getting a lot of responses. Your answers are still here: try again in ${waitText(blocked.retryAfter)}.` },
      { status: 429, headers: { "Retry-After": String(blocked.retryAfter) } },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill this field. Pretend success for bots.
  if (body.website) return NextResponse.json({ ok: true });

  try {
    const response = await submitResponse(params.slug, body.answers ?? {});
    // Make the response searchable for Ask right away; failures are retried at query time,
    // and so are responses past the daily embedding budget.
    if (!(await rateLimit([["embedAppDay", "app"]]))) await embedPending(response.formId, 20);
    // The response is already saved; the token lets the form ask a follow-up and add to it.
    return NextResponse.json({ ok: true, followUpToken: response.canFollowUp ? followUpToken(response.id) : undefined }, { status: 201 });
  } catch (error) {
    if (error instanceof SubmissionError) {
      return NextResponse.json({ message: error.message, questionId: error.questionId }, { status: 400 });
    }
    throw error;
  }
}
