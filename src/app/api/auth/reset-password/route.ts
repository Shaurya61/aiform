import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { CHECK_MESSAGES, checkCode } from "@/lib/codes";
import { db, schema } from "@/lib/db";
import { clientIp, tooMany } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const parsed = resetPasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0].message }, { status: 400 });
  const { email, code, password } = parsed.data;

  const limited = await tooMany([
    ["checkCodeEmail", `reset_password:${email}`],
    ["checkCodeIp", clientIp()],
  ]);
  if (limited) return limited;

  const result = await checkCode(email, "reset_password", code);
  if (result !== "ok") return NextResponse.json({ message: CHECK_MESSAGES[result], reason: result }, { status: 400 });

  await db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(password, 12) })
    .where(eq(schema.users.email, email));
  return NextResponse.json({ ok: true });
}
