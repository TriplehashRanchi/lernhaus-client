import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

// Workshops: tabs, the date filter and a few session rows grouped under a day.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="px-6 pt-6">
          <h1 className="text-2xl font-semibold tracking-tight">Workshops</h1>
          <div className="mt-4 flex gap-6 border-b border-border pb-3">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-24" />
          </div>
        </div>
        <div className="flex items-center gap-3 px-6 py-5">
          <Skeleton className="h-11 w-64 rounded-lg" />
          <Skeleton className="h-11 w-12 rounded-lg" />
          <Skeleton className="ml-auto h-11 w-44 rounded-lg" />
        </div>
        <div className="space-y-4 px-6 pb-6">
          <Skeleton className="h-10 w-full rounded-md" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-border p-4">
              <div className="w-56 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
              <Skeleton className="h-10 w-28 rounded-lg" />
              <Skeleton className="h-10 w-40 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
            </div>
          ))}
        </div>
      </section>
    </Busy>
  );
}
