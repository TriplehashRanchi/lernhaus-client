import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { SquareButtonSkeleton, SwitchSkeleton, TableSkeleton, w } from "@/components/skeletons/dashboard-growth";

// Automations: the Email Settings card (two fields and Save), then the Templates table of the five automatic
// emails with a switch and an edit button each.
export default function AutomationsLoading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <div className="space-y-5">
        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <h2 className="px-6 pb-4 pt-6 text-2xl font-semibold tracking-tight">Email Settings</h2>
          <div className="mx-6 mb-6 space-y-5 rounded-xl bg-surface p-5">
            {[40, 56].map((labelWidth, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4" style={{ width: `${labelWidth * 3}px` }} />
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-4 w-full max-w-sm" />
              </div>
            ))}
            <div className="flex justify-end">
              <Skeleton className="h-11 w-24 rounded-lg" />
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <h2 className="px-6 pb-4 pt-6 text-2xl font-semibold tracking-tight">Templates</h2>
          <div className="border-t border-border">
            <TableSkeleton
              headers={["Template Type", "Enabled", "Actions"]}
              rows={5}
              minWidth={544}
              headPad="py-5"
              rowPad="py-5"
              widths={["", "w-44 text-center", "w-36 text-center"]}
              className="rounded-none border-0"
              cell={(c, r) => {
                if (c === 0) return <Skeleton className="h-6" style={{ width: w(r, 40, 35) }} />;
                return (
                  <div className="flex justify-center">{c === 1 ? <SwitchSkeleton /> : <SquareButtonSkeleton />}</div>
                );
              }}
            />
          </div>
        </section>
      </div>
    </Busy>
  );
}
