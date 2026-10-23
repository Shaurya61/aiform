import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getOwnedForm } from "@/lib/data/forms";
import { isUuid } from "@/lib/utils";
import { FormBuilder } from "../../form-builder";

export const metadata: Metadata = { title: "Edit form" };

export default async function EditFormPage({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const form = isUuid(params.id) ? await getOwnedForm(user.id, params.id) : null;
  if (!form) notFound();

  return <FormBuilder form={form} />;
}
