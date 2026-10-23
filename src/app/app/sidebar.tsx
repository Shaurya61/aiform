"use client";

import { FileText, LayoutDashboard, LogOut, Menu, Plus, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { SidebarData } from "@/lib/data/forms";
import { FREE_PLAN } from "@/lib/plans";
import { cn } from "@/lib/utils";

type User = { name?: string | null; email?: string | null; image?: string | null };

export function Sidebar({ user, data }: { user: User; data: SidebarData }) {
  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r bg-card/40 md:flex">
        <SidebarContent user={user} data={data} />
      </aside>

      {/* Mobile top bar with a slide-out menu */}
      <MobileBar user={user} data={data} />
    </>
  );
}

function SidebarContent({ user, data, onNavigate }: { user: User; data: SidebarData; onNavigate?: () => void }) {
  const pathname = usePathname();
  const onFormsHome = pathname === "/app";
  const onNew = pathname === "/app/forms/new";

  return (
    <div className="flex h-full flex-col gap-6 px-3 py-5">
      <Wordmark href="/app" className="mx-2 text-lg" />

      <Button asChild className="h-10 justify-start gap-2.5 px-3" onClick={onNavigate}>
        <Link href="/app/forms/new" aria-current={onNew ? "page" : undefined}>
          <Plus aria-hidden />
          New form
        </Link>
      </Button>

      <nav aria-label="Main" className="flex flex-col gap-0.5">
        <NavItem href="/app" icon={LayoutDashboard} active={onFormsHome} onNavigate={onNavigate}>
          Home
        </NavItem>
        <NavItem href="/app/forms/new#ai" icon={Sparkles} active={false} onNavigate={onNavigate}>
          Create with AI
        </NavItem>
      </nav>

      <section aria-labelledby="recent-heading" className="min-h-0 flex-1 overflow-y-auto">
        <h2 id="recent-heading" className="px-2 text-xs font-medium text-muted-foreground">
          Recent
        </h2>
        {data.recent.length === 0 ? (
          <p className="mt-2 px-2 text-sm text-muted-foreground">Forms you create show up here.</p>
        ) : (
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {data.recent.map((f) => {
              const active = pathname.startsWith(`/app/forms/${f.id}`);
              return (
                <li key={f.id}>
                  <Link
                    href={`/app/forms/${f.id}`}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent",
                      active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                    title={f.title}
                  >
                    <span
                      aria-label={f.published ? "Live" : "Draft"}
                      className={cn("size-1.5 shrink-0 rounded-full", f.published ? "bg-emerald-600" : "border border-muted-foreground/60")}
                    />
                    <span className="min-w-0 flex-1 truncate">{f.title}</span>
                    {f.responseCount > 0 && (
                      <span className="rounded-full bg-muted px-1.5 text-[11px] font-medium text-muted-foreground group-hover:bg-background">
                        {f.responseCount.toLocaleString()}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="space-y-3">
        <UsageMeter data={data} />
        <ThemeToggle className="w-full" />
        <AccountCard user={user} />
      </div>
    </div>
  );
}

function UsageMeter({ data }: { data: SidebarData }) {
  const used = Math.min(data.formCount, FREE_PLAN.maxForms);
  const full = used >= FREE_PLAN.maxForms;
  return (
    <div className="px-2">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium">{FREE_PLAN.name}</span>
        <span className={cn("text-muted-foreground", full && "font-medium text-foreground")}>
          {used} of {FREE_PLAN.maxForms} forms
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 rounded-full bg-muted"
        role="meter"
        aria-label="Forms used"
        aria-valuemin={0}
        aria-valuemax={FREE_PLAN.maxForms}
        aria-valuenow={used}
      >
        <div className={cn("h-full rounded-full", full ? "bg-highlight ring-1 ring-foreground/20" : "bg-foreground")} style={{ width: `${(used / FREE_PLAN.maxForms) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {full ? "Delete a form to create another." : `${data.responsesThisMonth.toLocaleString()} ${data.responsesThisMonth === 1 ? "response" : "responses"} this month`}
      </p>
    </div>
  );
}

function NavItem({
  href,
  icon: Icon,
  active,
  count,
  onNavigate,
  children,
}: {
  href: string;
  icon: typeof FileText;
  active: boolean;
  count?: number;
  onNavigate?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent",
        active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="flex-1">{children}</span>
      {count !== undefined && count > 0 && <span className="text-xs tabular-nums text-muted-foreground">{count}</span>}
    </Link>
  );
}

function AccountCard({ user }: { user: User }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-2.5">
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" className="size-9 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold uppercase text-background">
            {(user.name ?? user.email ?? "?").charAt(0)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{user.name ?? user.email}</p>
          {user.name && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
        </div>
      </div>
      <SignOutButton className="mt-3 w-full" />
    </div>
  );
}

export function SignOutButton({ className }: { className?: string }) {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive", className)}
      isLoading={pending}
      onClick={() => {
        setPending(true);
        signOut({ callbackUrl: "/" });
      }}
    >
      {!pending && <LogOut aria-hidden />}
      {pending ? "Logging out…" : "Log out"}
    </Button>
  );
}

function MobileBar({ user, data }: { user: User; data: SidebarData }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="flex items-center justify-between border-b bg-background px-4 py-2.5 md:hidden">
      <Wordmark href="/app" />
      <div className="flex items-center gap-2">
        <Button asChild size="sm">
          <Link href="/app/forms/new">
            <Plus aria-hidden />
            New
          </Link>
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="icon" className="size-8" aria-label="Open menu">
              <Menu />
            </Button>
          </DialogTrigger>
          <DialogContent
            className="left-0 top-0 h-full max-w-[18rem] translate-x-0 translate-y-0 gap-0 rounded-none border-y-0 border-l-0 p-0 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:rounded-none [&>button:last-child]:hidden"
          >
            <DialogTitle className="sr-only">Menu</DialogTitle>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
            >
              <X className="size-4" />
            </button>
            <SidebarContent user={user} data={data} onNavigate={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
