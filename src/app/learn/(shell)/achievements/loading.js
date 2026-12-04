import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Achievements: one creator block with points and rank, a row of badges, and a leaderboard with period tabs.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Achievements</h1>
      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Skeleton className="h-6 w-48" />
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-4 w-14" />
            </div>
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
        </div>

        <ul className="flex flex-wrap gap-4 border-t border-border px-6 py-5">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="flex w-24 flex-col items-center">
              <Skeleton className="size-16 rounded-full" />
              <Skeleton className="mt-2 h-4 w-16" />
              <Skeleton className="mt-1 h-3 w-14" />
            </li>
          ))}
        </ul>

        <div className="border-t border-border">
          <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-4">
            <h3 className="font-semibold">Leaderboard</h3>
            <div className="flex gap-1">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-16 rounded-lg" />
              ))}
            </div>
          </div>
          <ol className="mt-3 divide-y divide-border border-t border-border">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex items-center gap-4 px-6 py-3">
                <Skeleton className="h-4 w-8" />
                <Skeleton className="h-4 flex-1" style={{ maxWidth: `${30 + ((i * 13) % 25)}%` }} />
                <span className="flex-1" />
                <Skeleton className="h-4 w-20" />
              </li>
            ))}
          </ol>
        </div>
      </section>
    </Busy>
  );
}
