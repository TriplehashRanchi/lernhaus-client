import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <div className="pb-4 sm:px-6 sm:pb-5 sm:pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">Workshops</h1>
        <Skeleton className="mt-2 h-4 w-80" />
      </div>
      <div className="space-y-3 border-border sm:border-t sm:p-6">
        <Skeleton className="h-10 w-full rounded-md" />
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex flex-col gap-4 rounded-2xl border border-border p-3 sm:flex-row">
            <Skeleton className="aspect-video w-full rounded-xl sm:w-56" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="mt-6 h-11 w-40 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </Busy>
  );
}
