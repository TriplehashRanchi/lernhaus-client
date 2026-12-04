import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { StatCardSkeleton } from "@/components/skeletons/settings-admin";

function CardBlock({ children }) {
  return (
    <div className="mt-8 flex flex-col gap-4 rounded-xl bg-card py-4 ring-1 ring-foreground/10">{children}</div>
  );
}

// Admin overview: heading, two rows of figure cards, the Demo school card and the Settings in use list.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-semibold tracking-tight">Admin overview</h1>
      <Skeleton className="mt-2 h-5 w-96 max-w-full" />

      <h2 className="mb-3 mt-8 text-lg font-semibold">Work and money owed</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Platform totals</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>

      <CardBlock>
        <div className="space-y-2 px-4">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-[34rem] max-w-full" />
        </div>
        <div className="flex flex-wrap items-center gap-3 px-4">
          <Skeleton className="h-10 w-40 rounded-lg" />
          <Skeleton className="h-10 w-36 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </CardBlock>

      <CardBlock>
        <div className="space-y-2 px-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="divide-y divide-border px-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="grid gap-1 py-3 sm:grid-cols-[220px_1fr]">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4" style={{ width: `${40 + ((i * 13) % 30)}%` }} />
            </div>
          ))}
        </div>
      </CardBlock>
    </Busy>
  );
}
