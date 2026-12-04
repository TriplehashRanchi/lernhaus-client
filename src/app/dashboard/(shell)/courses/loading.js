import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
      <Skeleton className="mt-6 h-11 w-full rounded-lg" />
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="flex flex-col rounded-2xl border border-border bg-background p-3">
            <Skeleton className="aspect-video w-full rounded-xl" />
            <div className="mt-2 flex justify-end">
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="mt-2 h-6" style={{ width: `${60 + ((i * 13) % 30)}%` }} />
            <Skeleton className="mt-2 h-4 w-28" />
            <Skeleton className="mt-2 h-3 w-4/5" />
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
