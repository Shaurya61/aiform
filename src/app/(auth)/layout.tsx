import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/app");

  return (
    <div className="flex min-h-screen flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center justify-between">
        <Wordmark className="text-lg" />
        <ThemeToggle compact />
      </header>
      <main className="flex flex-1 justify-center pb-24 pt-[8vh]">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
