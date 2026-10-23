import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { signupSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const parsed = signupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0].message }, { status: 400 });
  }

  const { name, email, password } = parsed.data;
  const inserted = await db
    .insert(schema.users)
    .values({ name, email, passwordHash: await bcrypt.hash(password, 12) })
    .onConflictDoNothing({ target: schema.users.email })
    .returning({ id: schema.users.id });

  if (inserted.length === 0) {
    return NextResponse.json({ message: "An account with this email already exists" }, { status: 409 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
