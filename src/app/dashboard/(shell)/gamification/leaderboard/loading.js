import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton, w } from "@/components/skeletons/dashboard-growth";

// Leaderboard: title, the five top performers, the period tabs, search and export, and the ranked table.
export default function LeaderboardLoading() {
  return (
    <Busy className="mx-auto max-w-7xl">
      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="px-6 pb-4 pt-6">
          <h1 className="text-2xl font-semibold tracking-tight">Leaderboard</h1>
          <h2 className="mt-5 text-lg font-semibold">Top 5 Performers</h2>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="flex flex-col items-center rounded-xl border border-border px-3 py-4 text-center">
                <Skeleton className="h-3.5 w-6" />
                <Skeleton className="mt-2 size-12 rounded-full" />
                <Skeleton className="mt-2 h-4 w-24" />
                <Skeleton className="mt-2 h-5 w-20" />
              </li>
            ))}
          </ol>
        </div>

        <nav aria-hidden className="flex gap-6 border-b border-border px-6">
          {["All time", "This month", "This week"].map((label, i) => (
            <span key={label} className={i === 0 ? "-mb-px border-b-2 border-brand-600 py-3 text-sm font-semibold text-brand-700" : "-mb-px border-b-2 border-transparent py-3 text-sm font-semibold text-muted-foreground"}>
              {label}
            </span>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-3 px-6 py-4">
          <Skeleton className="h-12 min-w-0 flex-1 rounded-lg" />
          <Skeleton className="h-12 w-28 rounded-lg" />
        </div>

        <TableSkeleton
          headers={["Rank", "User", "Contact", "Badge", "Points", "Courses", "Actions"]}
          rows={6}
          minWidth={860}
          className="rounded-none border-0 border-t"
          cell={(c, r) => {
            if (c === 0) return <Skeleton className="h-5 w-6" />;
            if (c === 1)
              return (
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                  <Skeleton className="h-4 w-28" />
                </div>
              );
            if (c === 2)
              return (
                <div className="space-y-2">
                  <Skeleton className="h-4" style={{ width: w(r, 60, 30) }} />
                  <Skeleton className="h-3.5 w-24" />
                </div>
              );
            if (c === 3)
              return (
                <div className="flex items-center gap-2">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 w-14" />
                </div>
              );
            if (c === 4) return <Skeleton className="h-5 w-12" />;
            if (c === 5) return <Skeleton className="h-4" style={{ width: w(r, 50, 40) }} />;
            return (
              <div className="flex justify-end">
                <Skeleton className="size-10 rounded-lg" />
              </div>
            );
          }}
        />
      </section>
    </Busy>
  );
}
