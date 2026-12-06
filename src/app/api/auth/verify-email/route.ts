import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { CHECK_MESSAGES, checkCode } from "@/lib/codes";
import { db, schema } from "@/lib/db";
import { clientIp, tooMany } from "@/lib/rate-limit";
import { codeSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const parsed = codeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0].message }, { status: 400 });
  const { email, code } = parsed.data;

  const limited = await tooMany([
    ["checkCodeEmail", `verify_email:${email}`],
    ["checkCodeIp", clientIp()],
  ]);
  if (limited) return limited;

  const result = await checkCode(email, "verify_email", code);
  if (result !== "ok") return NextResponse.json({ message: CHECK_MESSAGES[result], reason: result }, { status: 400 });

  await db
    .update(schema.users)
    .set({ emailVerifiedAt: new Date() })
    .where(and(eq(schema.users.email, email), isNull(schema.users.emailVerifiedAt)));
  return NextResponse.json({ ok: true });
}
