import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Achievements: one creator block with points and rank, a row of badges, and a leaderboard with period tabs.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Achievements</h1>
      <section className="max-sm:space-y-3 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-border px-4 py-4 sm:px-6 sm:py-5 max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:bg-background">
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

        <ul className="grid grid-cols-3 gap-3 border-border px-4 py-4 sm:flex sm:flex-wrap sm:gap-4 sm:border-t sm:px-6 sm:py-5 max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:bg-background">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="flex flex-col items-center sm:w-24">
              <Skeleton className="size-16 rounded-full" />
              <Skeleton className="mt-2 h-4 w-16" />
              <Skeleton className="mt-1 h-3 w-14" />
            </li>
          ))}
        </ul>

        <div className="border-border sm:border-t max-sm:overflow-hidden max-sm:rounded-xl max-sm:border max-sm:bg-background">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-6">
            <h3 className="font-semibold">Leaderboard</h3>
            <div className="flex gap-1">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-16 rounded-lg" />
              ))}
            </div>
          </div>
          <ol className="mt-3 divide-y divide-border border-t border-border">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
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
