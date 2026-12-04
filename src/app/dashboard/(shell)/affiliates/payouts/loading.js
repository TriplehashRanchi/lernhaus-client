import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { PersonCell, TableSkeleton, w } from "@/components/skeletons/dashboard-growth";

// Affiliate payouts: the hold-period note, the "what you owe" table and the payment history. The title and tabs come
// from the layout.
export default function AffiliatePayoutsLoading() {
  return (
    <Busy>
      <div className="space-y-5">
        <Skeleton className="h-4 w-full max-w-xl" />

        <TableSkeleton
          label="What you owe"
          headers={["Affiliate", "Pay to", "On hold", "Ready to pay", "Paid", "Action"]}
          rows={4}
          minWidth={860}
          rowPad="py-5"
          cell={(c, r) => {
            if (c === 0) return <PersonCell r={r} />;
            if (c === 1) return <Skeleton className="h-4" style={{ width: w(r, 55, 35) }} />;
            if (c === 5)
              return (
                <div className="flex justify-end">
                  <Skeleton className="h-10 w-32 rounded-lg" />
                </div>
              );
            return <Skeleton className="h-4 w-16" />;
          }}
        />

        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <h2 className="px-6 py-4 text-lg font-semibold">Payment history</h2>
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3.5" style={{ width: `${8 + ((i * 3) % 6)}rem` }} />
                </div>
                <Skeleton className="h-5 w-20" />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Busy>
  );
}
