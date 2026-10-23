import type { Metadata } from "next";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" google={googleEnabled} />
    </Suspense>
  );
}
