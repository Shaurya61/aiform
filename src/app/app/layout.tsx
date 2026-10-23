import { Wordmark } from "@/components/brand";
import { requireUser } from "@/lib/auth";
import { NavLinks, SignOutButton } from "./nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen md:grid md:grid-cols-[13.5rem_1fr]">
      <aside className="flex items-center justify-between border-b px-5 py-3 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:justify-start md:border-b-0 md:border-r md:px-3 md:py-5">
        <Wordmark href="/app" className="md:mx-2 md:mb-8" />
        <NavLinks />
        <div className="hidden md:mt-auto md:block md:px-2">
          <p className="truncate text-sm font-medium">{user.name ?? user.email}</p>
          {user.name && <p className="truncate text-sm text-muted-foreground">{user.email}</p>}
          <SignOutButton className="-ml-2 mt-2" />
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-8 md:px-12 md:py-12">{children}</main>
    </div>
  );
}
