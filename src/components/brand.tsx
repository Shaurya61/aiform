import Link from "next/link";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Wordmark: the name with a short marker stroke underneath, echoing the citation highlight. */
export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-baseline rounded-sm font-semibold tracking-tight", className)}>
      <span className="relative">
        <span aria-hidden className="absolute inset-x-[-2px] bottom-[0.08em] h-[0.42em] rounded-[1px] bg-highlight" />
        <span className="relative">{site.name}</span>
      </span>
    </Link>
  );
}
