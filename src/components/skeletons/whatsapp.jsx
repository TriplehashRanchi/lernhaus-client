import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// A WhatsApp automation page while it loads: a card with a heading and rows.
//   narrow: the Account Management page
export function WhatsappPageSkeleton({ title, rows = 5, narrow = false }) {
  return (
    <Busy className={narrow ? "mx-auto max-w-3xl" : "mx-auto max-w-6xl"}>
      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center justify-between gap-3 px-6 pb-4 pt-6">
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          <Skeleton className="h-9 w-40 rounded-lg" />
        </div>
        <div className="divide-y divide-border border-t border-border">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-6 py-5">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5" style={{ width: `${30 + ((i * 17) % 35)}%` }} />
                <Skeleton className="h-4 w-2/5" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
              <Skeleton className="size-10 rounded-lg" />
            </div>
          ))}
        </div>
      </section>
    </Busy>
  );
}
