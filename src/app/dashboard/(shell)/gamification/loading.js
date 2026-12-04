import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Points: the Points System card with its icon picker, point name field and the six "Assign Points" rows.
export default function PointsLoading() {
  return (
    <Busy className="mx-auto max-w-7xl">
      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4 pt-6">
          <h1 className="text-2xl font-semibold tracking-tight">Points System</h1>
          <Skeleton className="h-11 w-36 rounded-lg" />
        </div>

        <div className="space-y-6 px-6 pb-6">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Point Icon</p>
            <div className="flex flex-wrap items-center gap-4">
              <Skeleton className="size-16 rounded-xl" />
              <Skeleton className="h-10 w-28 rounded-lg" />
              <Skeleton className="h-10 w-52 rounded-lg" />
            </div>
            <Skeleton className="mt-2 h-3.5 w-56" />
          </div>
          <div className="max-w-sm space-y-2">
            <p className="text-sm font-semibold">Point Name</p>
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        </div>

        <div className="border-t border-border px-6 py-5">
          <h2 className="text-lg font-semibold">Assign Points</h2>
          <p className="mt-1 text-sm text-muted-foreground">Students earn these in courses where gamification is on. A new value applies to what they do from now on.</p>
          <ul className="mt-3 divide-y divide-border">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="space-y-2">
                  <Skeleton className="h-4" style={{ width: `${9 + ((i * 5) % 6)}rem` }} />
                  <Skeleton className="h-3.5" style={{ width: `${13 + ((i * 7) % 8)}rem` }} />
                </div>
                <Skeleton className="h-12 w-full rounded-lg sm:w-72" />
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end">
            <Skeleton className="h-11 w-36 rounded-lg" />
          </div>
        </div>
      </div>
    </Busy>
  );
}
