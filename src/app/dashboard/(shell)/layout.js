import { Suspense } from "react";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { requireCreator } from "@/lib/auth";
import { dashboardUser, hasModule } from "@/lib/team";
import { DashboardNav } from "@/components/dashboard/nav";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { DemoTour } from "@/components/demo/tour";
import { AuthProvider } from "@/components/auth-provider";
import { DashboardFrameSkeleton } from "@/components/ui/page-skeletons";
import { DashboardRouteSkeleton } from "@/components/skeletons/route/dashboard-route";

async function Shell({ children }) {
  // Session checks use the current time, so render at request time, never prerender.
  await connection();
  const { user, creator, member } = await requireCreator("/dashboard");
  // A team member sees their own name and photo in the corner, and only the modules they were given.
  const authUser = dashboardUser({ user, creator, member });
  return (
    <AuthProvider initialUser={authUser}>
    <div className="flex min-h-screen flex-col bg-surface">
      <DashboardTopbar />
      <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
        {/* The search box stays put; only the list of pages under it scrolls. */}
        <aside className="border-b border-border bg-background md:flex md:h-full md:w-80 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
          {hasModule(member, "courses") && <form
            action="/dashboard/courses"
            role="search"
            className="relative hidden shrink-0 border-b border-border px-2 py-4 md:block"
          >
            <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" aria-hidden />
            <input
              type="search"
              name="q"
              placeholder="Search…"
              aria-label="Search courses"
              className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
            />
          </form>}
          <div className="side-scroll px-2 py-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:py-4">
            <DashboardNav allowed={authUser.allowed} />
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
      </div>
    </div>
    {creator.isDemo && <DemoTour />}
    </AuthProvider>
  );
}

function ShellFallback() {
  return (
    <DashboardFrameSkeleton>
      <DashboardRouteSkeleton />
    </DashboardFrameSkeleton>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
