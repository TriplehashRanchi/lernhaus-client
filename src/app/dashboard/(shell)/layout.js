import { Suspense } from "react";
import { connection } from "next/server";
import { requireCreator } from "@/lib/auth";
import { dashboardUser } from "@/lib/team";
import { DashboardSearch } from "@/components/dashboard/search";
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
      <DashboardTopbar
        menu={
          <>
            <DashboardSearch allowed={authUser.allowed} isOwner={authUser.isOwner} demo={authUser.demo} className="block" />
            <div className="px-2 py-3">
              <DashboardNav allowed={authUser.allowed} isOwner={authUser.isOwner} demo={authUser.demo} />
            </div>
          </>
        }
      />
      <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
        {/* The search box stays put; only the list of pages under it scrolls. */}
        <aside className="hidden border-r border-border bg-background md:flex md:h-full md:w-80 md:shrink-0 md:flex-col">
          <DashboardSearch allowed={authUser.allowed} isOwner={authUser.isOwner} demo={authUser.demo} />
          <div className="side-scroll px-2 py-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:py-4">
            <DashboardNav allowed={authUser.allowed} isOwner={authUser.isOwner} demo={authUser.demo} />
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-3 py-5 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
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
