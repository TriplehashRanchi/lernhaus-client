import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireCreator } from "@/lib/auth";
import { DashboardNav } from "@/components/dashboard/nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

async function Shell({ children }) {
  const { creator } = await requireCreator("/dashboard");
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-border bg-surface px-3 py-3 md:w-60 md:shrink-0 md:border-b-0 md:border-r md:px-4 md:py-6">
        <div className="flex items-center justify-between md:block">
          <Link href="/" className="px-3 text-lg font-semibold tracking-tight text-brand-700">
            Creator Platform
          </Link>
          <form action="/auth/signout" method="post" className="md:hidden">
            <Button type="submit" variant="ghost" size="sm">Sign out</Button>
          </form>
        </div>
        <div className="mt-3 md:mt-8">
          <DashboardNav />
        </div>
        <div className="mt-6 hidden space-y-2 border-t border-border pt-4 md:block">
          <Link
            href={`/c/${creator.slug}`}
            target="_blank"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            View my page
          </Link>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost" className="w-full justify-start px-3">
              Sign out
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <div className="h-16 border-b border-border bg-surface md:h-auto md:w-60 md:border-r" />
      <div className="flex-1 space-y-4 p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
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
