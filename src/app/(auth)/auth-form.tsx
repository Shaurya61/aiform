"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OtpInput } from "@/components/ui/otp-input";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.8 0-5.2-1.9-6.1-4.5H2.2v2.8A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.9 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.2a11 11 0 0 0 0 9.8l3.7-2.8Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.1 1.6l3.1-3.1A11 11 0 0 0 2.2 7.1l3.7 2.8C6.8 7.3 9.2 5.4 12 5.4Z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

const PROVIDER_ICONS: Record<string, () => JSX.Element> = { google: GoogleIcon, github: GitHubIcon };

// Errors NextAuth (or our signIn callback) sends back as ?error=...
const OAUTH_ERRORS: Record<string, string> = {
  UnverifiedEmail: "That account doesn’t have a verified email address. Verify it with the provider, or sign up with email.",
  OAuthAccountNotLinked: "This email is already linked to another sign-in method. Log in the way you did before.",
  AccessDenied: "Sign-in was cancelled.",
};

/** Only same-site paths; anything else falls back to the dashboard. */
function safeCallback(raw: string | null) {
  return raw?.startsWith("/") && !raw.startsWith("//") ? raw : "/app";
}

export function AuthForm({ mode, providers }: { mode: "login" | "signup"; providers: { id: string; name: string }[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = safeCallback(params.get("callbackUrl"));
  const oauthError = params.get("error");
  const [error, setError] = useState<string | null>(
    oauthError ? (OAUTH_ERRORS[oauthError] ?? "Couldn’t sign you in with that provider. Try again or use email.") : null,
  );
  const [pending, setPending] = useState(false);
  // Set when the email still needs confirming; the password stays in memory to sign in afterwards.
  const [verifying, setVerifying] = useState<{ email: string; password: string } | null>(null);

  async function finishSignIn(email: string, password: string) {
    const res = await signIn("credentials", { email, password, redirect: false });
    if (res?.error) return res.error;
    router.push(callbackUrl);
    router.refresh();
    return null;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;

    if (mode === "signup") {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        setError((await res.json()).message ?? "Couldn’t create your account. Try again.");
        setPending(false);
        return;
      }
      setVerifying({ email: data.email.trim().toLowerCase(), password: data.password });
      setPending(false);
      return;
    }

    const failure = await finishSignIn(data.email, data.password);
    if (failure === "EMAIL_NOT_VERIFIED") {
      await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email, purpose: "verify_email" }),
      });
      setVerifying({ email: data.email.trim().toLowerCase(), password: data.password });
    } else if (failure?.startsWith("RATE_LIMITED:")) {
      const minutes = Math.max(1, Math.ceil(Number(failure.split(":")[1]) / 60) || 1);
      setError(`Too many login attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`);
    } else if (failure) {
      setError("That email and password don’t match an account.");
    }
    setPending(false);
  }

  const isSignup = mode === "signup";

  if (verifying) {
    return <VerifyEmail email={verifying.email} onBack={() => setVerifying(null)} onVerified={() => finishSignIn(verifying.email, verifying.password)} />;
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">{isSignup ? "Create your account" : "Log in"}</h1>
      <p className="mt-2 text-muted-foreground">
        {isSignup ? "Free during beta. No card needed." : "Welcome back."}
      </p>

      {providers.length > 0 ? (
        <>
          <div className="mt-8 space-y-2.5">
            {providers.map((p) => {
              const Icon = PROVIDER_ICONS[p.id];
              return (
                <Button key={p.id} type="button" variant="outline" size="lg" className="w-full" onClick={() => signIn(p.id, { callbackUrl })}>
                  {Icon && <Icon />}
                  Continue with {p.name}
                </Button>
              );
            })}
          </div>
          <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : (
        <div className="h-8" />
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        {isSignup && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" autoComplete="name" required />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="password">Password</Label>
            {!isSignup && (
              <Link href="/forgot-password" className="rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Forgot password?
              </Link>
            )}
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            required
            aria-describedby={isSignup ? "password-hint" : undefined}
          />
          {isSignup && (
            <p id="password-hint" className="text-sm text-muted-foreground">
              At least 8 characters.
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" isLoading={pending}>
          {isSignup ? "Create account" : "Log in"}
        </Button>
      </form>

      <p className="mt-8 text-sm text-muted-foreground">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link href={isSignup ? "/login" : "/signup"} className="rounded-sm font-medium text-foreground underline underline-offset-4">
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}

function VerifyEmail({ email, onBack, onVerified }: { email: string; onBack: () => void; onVerified: () => Promise<string | null> }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function verify(value = code) {
    if (value.length !== 6 || pending) return;
    setPending(true);
    setError(null);
    const res = await fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code: value }),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).message ?? "Couldn’t verify the code. Try again.");
      setCode("");
      setPending(false);
      return;
    }
    const failure = await onVerified();
    if (failure) {
      setError("Your email is confirmed. Log in to continue.");
      setPending(false);
    }
  }

  async function resend() {
    setError(null);
    setNotice(null);
    const res = await fetch("/api/auth/send-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, purpose: "verify_email" }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 429) {
      setCooldown(body.retryAfter ?? 60);
      return;
    }
    setNotice("New code sent.");
    setCode("");
    setCooldown(60);
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Check your email</h1>
      <p className="mt-2 text-muted-foreground">
        We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>. Enter it to confirm your account.
      </p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          verify();
        }}
      >
        <OtpInput value={code} onChange={setCode} onComplete={verify} invalid={Boolean(error)} disabled={pending} />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && !error && (
          <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
            {notice}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" isLoading={pending} disabled={code.length !== 6}>
          Confirm email
        </Button>
      </form>
      <div className="mt-6 flex items-center justify-between text-sm">
        <button type="button" onClick={onBack} className="rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Use a different email
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0}
          className="rounded-sm font-medium underline-offset-4 hover:underline disabled:font-normal disabled:text-muted-foreground disabled:no-underline"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">Can’t find it? Check your spam folder. The code expires in 10 minutes.</p>
    </div>
  );
}
