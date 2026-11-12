import { Suspense } from "react";
import { connection } from "next/server";
import { Search } from "lucide-react";
import { requireCreator } from "@/lib/auth";
import { DashboardNav } from "@/components/dashboard/nav";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { AuthProvider } from "@/components/auth-provider";
import { Skeleton } from "@/components/ui/skeleton";

async function Shell({ children }) {
  // Session checks use the current time, so render at request time, never prerender.
  await connection();
  const { user, creator } = await requireCreator("/dashboard");
  const authUser = {
    id: user.id,
    email: user.email,
    name: creator.displayName || user.name || user.email,
    avatarUrl: creator.avatarUrl,
    slug: creator.slug,
    role: user.role,
  };
  return (
    <AuthProvider initialUser={authUser}>
    <div className="flex min-h-screen flex-col bg-surface">
      <DashboardTopbar />
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="border-b border-border bg-background px-3 py-3 md:w-64 md:shrink-0 md:border-b-0 md:border-r md:px-4 md:py-5">
          <form action="/dashboard/courses" role="search" className="relative mb-3 hidden md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              placeholder="Search courses…"
              aria-label="Search courses"
              className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
            />
          </form>
          <DashboardNav />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
    </AuthProvider>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <div className="h-16 border-b border-border bg-background" />
      <div className="flex flex-1 flex-col md:flex-row">
        <div className="hidden w-64 border-r border-border bg-background md:block" />
        <div className="flex-1 space-y-4 p-8">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
