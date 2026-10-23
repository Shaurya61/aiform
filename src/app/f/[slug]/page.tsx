import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedForm } from "@/lib/data/forms";
import { site } from "@/lib/site";
import { PublicForm } from "./public-form";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const form = await getPublishedForm(params.slug);
  return { title: form?.title ?? "Form not found", robots: { index: false } };
}

export default async function PublicFormPage({ params }: Props) {
  const form = await getPublishedForm(params.slug);
  if (!form) notFound();

  return (
    <div className="flex min-h-screen flex-col px-5 sm:px-8">
      <main className="mx-auto w-full max-w-xl flex-1 py-14 sm:py-20">
        <PublicForm slug={params.slug} form={form} />
      </main>
      <footer className="py-6 text-center text-xs text-muted-foreground">
        Made with{" "}
        <a href={site.url} className="rounded-sm underline underline-offset-4">
          {site.name}
        </a>
      </footer>
    </div>
  );
}
