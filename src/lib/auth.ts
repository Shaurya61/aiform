import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { getServerSession, type AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { loginSchema } from "@/lib/validators";

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const authOptions: AuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    ...(googleEnabled
      ? [GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! })]
      : []),
    CredentialsProvider({
      name: "Email",
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await db.query.users.findFirst({
          where: eq(schema.users.email, parsed.data.email),
        });
        // Same response for unknown email and wrong password.
        if (!user?.passwordHash) return null;
        if (!(await bcrypt.compare(parsed.data.password, user.passwordHash))) return null;
        // Correct password but unconfirmed email: the login screen switches to the code step.
        if (!user.emailVerifiedAt) throw new Error("EMAIL_NOT_VERIFIED");

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      if (!profile?.email || !(profile as { email_verified?: boolean }).email_verified) return false;

      // Links to an existing email/password account with the same verified email.
      // Google has verified the address, so this also verifies a pending email/password signup.
      await db
        .insert(schema.users)
        .values({ email: profile.email.toLowerCase(), name: profile.name, image: (profile as { picture?: string }).picture, emailVerifiedAt: new Date() })
        .onConflictDoUpdate({ target: schema.users.email, set: { emailVerifiedAt: sql`coalesce(${schema.users.emailVerifiedAt}, now())` } });
      return true;
    },
    async jwt({ token, user, account }) {
      if (!user) return token;
      if (account?.provider === "google") {
        // `user.id` is Google's id here; swap in ours.
        const row = await db.query.users.findFirst({
          where: eq(schema.users.email, user.email!.toLowerCase()),
          columns: { id: true },
        });
        token.uid = row?.id;
      } else {
        token.uid = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid;
      return session;
    },
  },
};

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  return session?.user?.id ? session.user : null;
}

/** For server components and actions behind auth. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
