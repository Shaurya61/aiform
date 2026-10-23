import { formatDistanceToNowStrict } from "date-fns";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { listForms } from "@/lib/data/forms";
import { FREE_PLAN } from "@/lib/plans";
import { StatusLabel } from "./status-label";

export const metadata: Metadata = { title: "Forms" };

export default async function FormsPage() {
  const user = await requireUser();
  const forms = await listForms(user.id);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Forms</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {forms.length} of {FREE_PLAN.maxForms} forms used on the {FREE_PLAN.name.toLowerCase()}
          </p>
        </div>
        {forms.length > 0 &&
          (forms.length < FREE_PLAN.maxForms ? (
            <Button asChild>
              <Link href="/app/forms/new">New form</Link>
            </Button>
          ) : (
            <span className="text-sm text-muted-foreground">Limit reached</span>
          ))}
      </div>

      {forms.length === 0 ? (
        <div className="mt-16 max-w-md">
          <h2 className="text-lg font-semibold">Create your first form</h2>
          <p className="mt-2 text-muted-foreground">
            Add a few questions, publish it, and share the link with customers. Their answers show up here.
          </p>
          <Button asChild className="mt-6">
            <Link href="/app/forms/new">New form</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-8 divide-y border-y">
          {forms.map((f) => (
            <li key={f.id}>
              <Link
                href={`/app/forms/${f.id}`}
                className="-mx-3 grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 rounded-md px-3 py-4 transition-colors hover:bg-accent sm:grid-cols-[1fr_6rem_7rem_8rem]"
              >
                <span className="truncate font-medium">{f.title}</span>
                <StatusLabel published={f.published} className="justify-self-end sm:justify-self-start" />
                <span className="text-sm text-muted-foreground tabular-nums">
                  {f.responseCount} {f.responseCount === 1 ? "response" : "responses"}
                </span>
                <span className="text-right text-sm text-muted-foreground">
                  {f.lastResponseAt
                    ? `Last ${formatDistanceToNowStrict(new Date(f.lastResponseAt), { addSuffix: true })}`
                    : "No responses yet"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
