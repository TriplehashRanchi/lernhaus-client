import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";

// Workshop details: back link, title with the host button, then labelled rows.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <section className="rounded-2xl border border-border bg-background px-6 pb-4 pt-6">
        <Skeleton className="h-4 w-36" />
        <div className="mt-3 flex items-start justify-between gap-4 pb-6">
          <Skeleton className="h-7 w-80" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="grid gap-2 border-t border-border py-6 md:grid-cols-[14rem_1fr] md:gap-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className={i === 3 ? "aspect-video w-64 rounded-xl" : "h-5 w-2/3"} />
          </div>
        ))}
      </section>
    </Busy>
  );
}
