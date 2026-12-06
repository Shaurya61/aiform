import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { issueCode } from "@/lib/codes";
import { db, schema } from "@/lib/db";
import { clientIp, tooMany } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/validators";

/**
 * Creates an unverified account and emails a verification code. Signing up
 * again with an unverified email replaces the pending details, so an abandoned
 * signup can be retried; the account stays unusable until the code is entered.
 */
export async function POST(request: Request) {
  const limited = await tooMany([["signupIp", clientIp()]]);
  if (limited) return limited;

  const parsed = signupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0].message }, { status: 400 });
  }
  const { name, email, password } = parsed.data;

  const existing = await db.query.users.findFirst({
    where: eq(schema.users.email, email),
    columns: { id: true, emailVerifiedAt: true },
  });
  if (existing?.emailVerifiedAt) {
    return NextResponse.json({ message: "An account with this email already exists. Log in instead." }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  if (existing) {
    await db.update(schema.users).set({ name, passwordHash }).where(eq(schema.users.id, existing.id));
  } else {
    await db.insert(schema.users).values({ name, email, passwordHash }).onConflictDoNothing({ target: schema.users.email });
  }

  await issueCode(email, "verify_email");
  return NextResponse.json({ ok: true, verify: true }, { status: 201 });
}
