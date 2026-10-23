"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [{ href: "/app", label: "Forms", match: (p: string) => p === "/app" || p.startsWith("/app/forms") }];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex items-center gap-1 md:flex-col md:items-stretch">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.match(pathname) ? "page" : undefined}
          className={cn(
            "rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
            "aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground",
          )}
        >
          {l.label}
        </Link>
      ))}
      <SignOutButton className="md:hidden" />
    </nav>
  );
}

export function SignOutButton({ className }: { className?: string }) {
  return (
    <Button variant="ghost" size="sm" className={className} onClick={() => signOut({ callbackUrl: "/" })}>
      Log out
    </Button>
  );
}
