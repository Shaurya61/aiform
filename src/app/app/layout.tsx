import { requireUser } from "@/lib/auth";
import { getSidebarData } from "@/lib/data/forms";
import { Sidebar } from "./sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const data = await getSidebarData(user.id);

  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr]">
      <Sidebar user={user} data={data} />
      <main className="min-w-0 px-5 py-8 sm:px-8 md:px-12 md:py-12">{children}</main>
    </div>
  );
}
