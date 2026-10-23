import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center">
        <Wordmark className="text-lg" />
      </header>
      <main className="mx-auto w-full max-w-sm flex-1 pt-[12vh]">
        <h1 className="text-2xl font-semibold">This page doesn’t exist</h1>
        <p className="mt-2 text-muted-foreground">
          If you followed a form link, it may have been unpublished or the address is incomplete.
        </p>
        <Button asChild className="mt-6">
          <Link href="/">Go to home page</Link>
        </Button>
      </main>
    </div>
  );
}
