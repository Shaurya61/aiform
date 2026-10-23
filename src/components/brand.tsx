import Link from "next/link";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** The Sayso mark: a speech bubble with one line highlighted, i.e. what a customer said, marked as evidence. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-6 shrink-0", className)}>
      <path d="M7 3h18a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H15l-6.5 5v-5H7a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z" fill="currentColor" />
      <rect x="8" y="9.5" width="11" height="3" rx="1.5" fill="hsl(var(--background))" opacity=".55" />
      <rect x="7" y="15.5" width="18" height="4.5" rx="1" fill="hsl(var(--highlight))" />
    </svg>
  );
}

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 rounded-sm font-semibold tracking-tight", className)}>
      <LogoMark className="size-[1.4em]" />
      <span>{site.name}</span>
    </Link>
  );
}
