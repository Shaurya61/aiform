import { NextResponse } from "next/server";
import { embedPending } from "@/lib/ai/embeddings";
import { SubmissionError, submitResponse } from "@/lib/data/responses";

export async function POST(request: Request, { params }: { params: { slug: string } }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill this field. Pretend success for bots.
  if (body.website) return NextResponse.json({ ok: true });

  try {
    const response = await submitResponse(params.slug, body.answers ?? {});
    // Make the response searchable for Ask right away; failures are retried at query time.
    await embedPending(response.formId, 20);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof SubmissionError) {
      return NextResponse.json({ message: error.message, questionId: error.questionId }, { status: 400 });
    }
    throw error;
  }
}
