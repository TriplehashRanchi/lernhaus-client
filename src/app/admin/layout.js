import { Suspense } from "react";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { waitingCounts } from "@/lib/admin-stats";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminTopbar } from "@/components/admin/topbar";
import { AuthProvider } from "@/components/auth-provider";
import { DashboardFrameSkeleton } from "@/components/ui/page-skeletons";
import { AdminRouteSkeleton } from "@/components/skeletons/route/admin-route";

export const metadata = { title: "Admin", robots: { index: false } };

// The platform owner's area, built like the creator dashboard: a top bar, a left menu with search,
// and a main area that scrolls on its own. Every page and action checks admin access on the server again.
async function Frame({ children }) {
  await connection();
  const user = await requireAdmin("/admin");
  const waiting = await waitingCounts();
  const authUser = { id: user.id, email: user.email, name: user.name || "Admin", avatarUrl: null, role: user.role };

  return (
    <AuthProvider initialUser={authUser}>
      <div className="flex min-h-screen flex-col bg-surface">
        <AdminTopbar waiting={waiting} />
        <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
          <aside className="side-scroll border-b border-border bg-background md:h-full md:w-80 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
            <form action="/admin/orders" role="search" className="relative hidden border-b border-border px-4 py-4 md:block">
              <Search className="pointer-events-none absolute left-8 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" aria-hidden />
              <input
                type="search"
                name="q"
                placeholder="Search…"
                aria-label="Search all orders"
                className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
              />
            </form>
            <div className="px-3 py-3 md:px-4 md:py-4">
              <AdminNav waiting={waiting} />
            </div>
          </aside>
          <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </div>
    </AuthProvider>
  );
}

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={
        <DashboardFrameSkeleton>
          <AdminRouteSkeleton />
        </DashboardFrameSkeleton>
      }>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
