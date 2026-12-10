import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

// My account: the "Hello" card with the photo, the link cards and the Logout button.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-5xl">
      <section className="flex w-full max-w-md items-center justify-between gap-4 rounded-2xl border border-border bg-background px-8 py-7">
        <div className="min-w-0 space-y-3">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-40" />
        </div>
        <Skeleton className="size-24 shrink-0 rounded-full" />
      </section>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex flex-col rounded-2xl border border-border bg-background p-7">
            <Skeleton className="size-12 rounded-full" />
            <div className="mt-5 flex items-center justify-between gap-2">
              <Skeleton className="h-6 w-44" />
              <Skeleton className="size-5 rounded" />
            </div>
            <Skeleton className="mt-3 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-3/4" />
            {i === 1 && <Skeleton className="mt-4 h-7 w-28 rounded-full" />}
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-center gap-3">
        <Skeleton className="h-14 w-full max-w-md rounded-xl" />
        <Skeleton className="h-5 w-40" />
      </div>
    </Busy>
  );
}
