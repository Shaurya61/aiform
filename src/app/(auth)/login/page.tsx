import type { Metadata } from "next";
import { Suspense } from "react";
import { socialProviders } from "@/lib/auth";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" providers={socialProviders} />
    </Suspense>
  );
}
