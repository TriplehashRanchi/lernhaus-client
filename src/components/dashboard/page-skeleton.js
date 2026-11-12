import { Skeleton } from "@/components/ui/skeleton";

// Shown while a dashboard page loads. Each section has its own loading.js that re-exports this,
// because instant navigation needs a loading boundary at every segment that changes.
export default function DashboardPageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    </div>
  );
}
