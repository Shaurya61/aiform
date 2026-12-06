import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { getServerSession, type AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GithubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";

const env = process.env;

/**
 * Social providers, each switched on by its credentials being present. The
 * login page renders a button for every enabled one.
 */
const SOCIAL = [
  {
    id: "google",
    name: "Google",
    enabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    provider: () => GoogleProvider({ clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! }),
  },
  {
    id: "github",
    name: "GitHub",
    enabled: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    provider: () =>
      GithubProvider({
        clientId: env.GITHUB_CLIENT_ID!,
        clientSecret: env.GITHUB_CLIENT_SECRET!,
        authorization: { params: { scope: "read:user user:email" } },
        // GitHub's profile email can be unverified or hidden, so use the verified primary address only.
        userinfo: {
          url: "https://api.github.com/user",
          async request({ tokens }) {
            const headers = { Authorization: `Bearer ${tokens.access_token}`, "User-Agent": "sayso" };
            const [profile, emails] = await Promise.all([
              fetch("https://api.github.com/user", { headers }).then((r) => r.json()),
              fetch("https://api.github.com/user/emails", { headers }).then((r) => r.json()),
            ]);
            const primary = Array.isArray(emails)
              ? (emails as { email: string; primary: boolean; verified: boolean }[]).find((e) => e.primary && e.verified)
              : undefined;
            return { ...profile, email: primary?.email ?? null, email_verified: Boolean(primary) };
          },
        },
      }),
  },
] as const;

export const socialProviders = SOCIAL.filter((p) => p.enabled).map(({ id, name }) => ({ id, name }));

export const authOptions: AuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    ...SOCIAL.filter((p) => p.enabled).map((p) => p.provider()),
    CredentialsProvider({
      name: "Email",
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const ip = clientIp();
        const blocked = await rateLimit([
          ["loginEmailIp", `${parsed.data.email}:${ip}`],
          ["loginIp", ip],
          ["loginEmail", parsed.data.email],
        ]);
        if (blocked) throw new Error(`RATE_LIMITED:${blocked.retryAfter}`);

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
    async signIn({ account, profile, user }) {
      if (account?.type !== "oauth") return true;
      const email = profile?.email?.toLowerCase();
      // Only a provider-verified email may link to (or create) an account; otherwise
      // anyone could attach someone else's address to a social login.
      if (!email || (profile as { email_verified?: boolean }).email_verified !== true) {
        return "/login?error=UnverifiedEmail";
      }

      // Links to an existing account with the same email, and verifies a pending email/password signup.
      await db
        .insert(schema.users)
        .values({ email, name: profile?.name ?? user.name, image: user.image, emailVerifiedAt: new Date() })
        .onConflictDoUpdate({ target: schema.users.email, set: { emailVerifiedAt: sql`coalesce(${schema.users.emailVerifiedAt}, now())` } });
      return true;
    },
    async jwt({ token, user, account }) {
      if (!user) return token;
      if (account?.type === "oauth") {
        // `user.id` is the provider's id here; swap in ours.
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
