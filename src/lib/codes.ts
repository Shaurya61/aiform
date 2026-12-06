import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { codeEmail, sendEmail } from "@/lib/email";

const { emailCodes } = schema;

export type CodePurpose = "verify_email" | "reset_password";

const TTL_MS = 10 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_ATTEMPTS = 5;

function hash(email: string, purpose: CodePurpose, code: string) {
  return createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "dev-secret").update(`${purpose}:${email}:${code}`).digest("hex");
}

/**
 * Creates (or replaces) the code for this email and purpose and emails it.
 * Returns the seconds to wait if a code was sent too recently.
 */
export async function issueCode(email: string, purpose: CodePurpose): Promise<{ sent: true } | { retryAfter: number }> {
  const existing = await db.query.emailCodes.findFirst({
    where: and(eq(emailCodes.email, email), eq(emailCodes.purpose, purpose)),
    columns: { createdAt: true },
  });
  if (existing) {
    const wait = RESEND_COOLDOWN_MS - (Date.now() - existing.createdAt.getTime());
    if (wait > 0) return { retryAfter: Math.ceil(wait / 1000) };
  }

  const blocked = await rateLimit([["sendCodeEmail", `${purpose}:${email}`]]);
  if (blocked) return { retryAfter: blocked.retryAfter };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const values = { email, purpose, codeHash: hash(email, purpose, code), attempts: 0, expiresAt: new Date(Date.now() + TTL_MS), createdAt: new Date() };
  await db
    .insert(emailCodes)
    .values(values)
    .onConflictDoUpdate({ target: [emailCodes.email, emailCodes.purpose], set: values });

  await sendEmail({ to: email, ...codeEmail(code, purpose) });
  return { sent: true };
}

export type CheckResult = "ok" | "invalid" | "expired" | "too_many_attempts";

/** Checks a code; consumes it on success. Wrong guesses count toward a limit. */
export async function checkCode(email: string, purpose: CodePurpose, code: string): Promise<CheckResult> {
  const row = await db.query.emailCodes.findFirst({ where: and(eq(emailCodes.email, email), eq(emailCodes.purpose, purpose)) });
  if (!row) return "invalid";
  if (row.expiresAt.getTime() < Date.now()) return "expired";
  if (row.attempts >= MAX_ATTEMPTS) return "too_many_attempts";

  const expected = Buffer.from(row.codeHash, "hex");
  const actual = Buffer.from(hash(email, purpose, code.trim()), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await db.update(emailCodes).set({ attempts: row.attempts + 1 }).where(eq(emailCodes.id, row.id));
    return row.attempts + 1 >= MAX_ATTEMPTS ? "too_many_attempts" : "invalid";
  }
  await db.delete(emailCodes).where(eq(emailCodes.id, row.id));
  return "ok";
}

export const CHECK_MESSAGES: Record<Exclude<CheckResult, "ok">, string> = {
  invalid: "That code isn’t right. Check the email and try again.",
  expired: "That code has expired. Send a new one.",
  too_many_attempts: "Too many wrong attempts. Send a new code.",
};
