"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OtpInput } from "@/components/ui/otp-input";

export function ForgotPasswordForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "reset">("email");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await fetch("/api/auth/send-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, purpose: "reset_password" }),
    });
    const body = await res.json().catch(() => ({}));
    setPending(false);
    // 429 means a code was sent moments ago; it's still valid, so move on.
    if (!res.ok && res.status !== 429) {
      setError(body.message ?? "Couldn’t send the code. Try again.");
      return;
    }
    setStep("reset");
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, password }),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).message ?? "Couldn’t reset your password. Try again.");
      setPending(false);
      return;
    }
    const login = await signIn("credentials", { email, password, redirect: false });
    if (login?.error) {
      router.push("/login");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  if (step === "email") {
    return (
      <div>
        <h1 className="text-2xl font-semibold">Reset your password</h1>
        <p className="mt-2 text-muted-foreground">Enter your account email and we’ll send you a 6-digit code.</p>
        <form onSubmit={sendCode} className="mt-8 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" isLoading={pending}>
            Send code
          </Button>
        </form>
        <p className="mt-8 text-sm text-muted-foreground">
          Remembered it?{" "}
          <Link href="/login" className="rounded-sm font-medium text-foreground underline underline-offset-4">
            Log in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">
        If <span className="font-medium text-foreground">{email}</span> has an account, a code is on its way. Enter it below with your new password.
      </p>
      <form onSubmit={reset} className="mt-8 space-y-5">
        <div className="space-y-1.5">
          <Label>Code</Label>
          <OtpInput value={code} onChange={setCode} invalid={Boolean(error)} disabled={pending} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="text-sm text-muted-foreground">At least 8 characters.</p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" isLoading={pending} disabled={code.length !== 6 || password.length < 8}>
          Reset password
        </Button>
      </form>
      <button
        type="button"
        onClick={() => {
          setStep("email");
          setCode("");
          setError(null);
        }}
        className="mt-6 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Use a different email
      </button>
    </div>
  );
}
