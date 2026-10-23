import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormRenderer } from "@/components/form-renderer/form-renderer";
import { getPublishedForm } from "@/lib/data/forms";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const form = await getPublishedForm(params.slug);
  return { title: form?.title ?? "Form not found", robots: { index: false } };
}

export default async function PublicFormPage({ params }: Props) {
  const form = await getPublishedForm(params.slug);
  if (!form) notFound();

  return <FormRenderer form={form} slug={params.slug} mode="live" />;
}
