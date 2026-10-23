import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { countForms } from "@/lib/data/forms";
import { FREE_PLAN } from "@/lib/plans";
import { FormBuilder } from "../form-builder";

export const metadata: Metadata = { title: "New form" };

export default async function NewFormPage() {
  const user = await requireUser();
  if ((await countForms(user.id)) < FREE_PLAN.maxForms) return <FormBuilder />;

  return (
    <div className="mx-auto max-w-lg pt-10">
      <p className="text-sm font-medium text-muted-foreground">{FREE_PLAN.name}</p>
      <h1 className="mt-2 text-2xl font-semibold">You’re using all {FREE_PLAN.maxForms} forms</h1>
      <p className="mt-3 text-muted-foreground">
        The free beta includes {FREE_PLAN.maxForms} forms per account. Delete a form you no longer need to make room for a new one.
        Responses and AI analysis stay unlimited during the beta.
      </p>
      <Button asChild className="mt-6">
        <Link href="/app">Manage your forms</Link>
      </Button>
    </div>
  );
}
