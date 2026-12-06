import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { issueCode } from "@/lib/codes";
import { db, schema } from "@/lib/db";
import { clientIp, tooMany, waitText } from "@/lib/rate-limit";
import { emailOnlySchema } from "@/lib/validators";

/**
 * Sends a verification or password-reset code. Always answers "sent" for
 * unknown emails so the endpoint can't be used to find out who has an account.
 */
export async function POST(request: Request) {
  const limited = await tooMany([["sendCodeIp", clientIp()]]);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = emailOnlySchema.safeParse(body);
  const purpose = body?.purpose === "reset_password" ? "reset_password" : "verify_email";
  if (!parsed.success) return NextResponse.json({ message: "Enter a valid email address" }, { status: 400 });
  const { email } = parsed.data;

  const user = await db.query.users.findFirst({
    where: eq(schema.users.email, email),
    columns: { emailVerifiedAt: true, passwordHash: true },
  });
  const eligible = purpose === "verify_email" ? user && !user.emailVerifiedAt : user?.emailVerifiedAt && user.passwordHash;
  if (!eligible) return NextResponse.json({ ok: true });

  const result = await issueCode(email, purpose);
  if ("retryAfter" in result) {
    return NextResponse.json({ message: `Wait ${waitText(result.retryAfter)} before sending another code.`, retryAfter: result.retryAfter }, { status: 429 });
  }
  return NextResponse.json({ ok: true });
}
