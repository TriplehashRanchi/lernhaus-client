import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-4 pt-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
          <p className="mt-1 text-sm text-muted-foreground">Build your lessons and manage what students see.</p>
        </div>
        <Skeleton className="h-11 w-40 rounded-lg" />
      </div>
      <div className="px-6 pb-5">
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
      <ul className="grid gap-5 border-t border-border p-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="flex flex-col rounded-2xl border border-border bg-background p-3">
            <Skeleton className="aspect-video w-full rounded-xl" />
            <div className="mt-2 flex justify-end">
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="mt-2 h-6" style={{ width: `${60 + ((i * 13) % 30)}%` }} />
            <Skeleton className="mt-2 h-4 w-28" />
            <Skeleton className="mt-3 h-4 w-full" />
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-10 flex-1 rounded-lg" />
              <Skeleton className="size-10 rounded-lg" />
            </div>
          </li>
        ))}
      </ul>
    </Busy>
  );
}
