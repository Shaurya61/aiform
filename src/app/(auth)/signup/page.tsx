import type { Metadata } from "next";
import { Suspense } from "react";
import { socialProviders } from "@/lib/auth";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" providers={socialProviders} />
    </Suspense>
  );
}
