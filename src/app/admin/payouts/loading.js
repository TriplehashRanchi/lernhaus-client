import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { AdminTitle, TableSkeleton } from "@/components/skeletons/settings-admin";

const card = "overflow-hidden rounded-2xl border border-border bg-background";

// Payouts: title, the "Waiting to be sent" table and the "Recently handled" table.
export default function Loading() {
  return (
    <Busy className="space-y-5">
      <AdminTitle>Payouts</AdminTitle>

      <section className={card}>
        <div className="flex items-center gap-3 px-6 pb-4 pt-6">
          <h2 className="text-lg font-semibold">Waiting to be sent</h2>
          <Skeleton className="h-6 w-8 rounded-full" />
        </div>
        <div className="border-t border-border">
          <TableSkeleton
            headers={["w-16", "w-16", "w-36", "w-40"]}
            rows={2}
            min="min-w-[980px]"
            columns={[
              ["h-5 w-40", "w-48", "w-36"],
              ["h-6 w-24"],
              ["w-56", "w-44", "w-52", "w-40", "w-36", "w-24"],
              ["h-10 w-48 rounded-lg"],
            ]}
          />
        </div>
      </section>

      <section className={card}>
        <h2 className="px-6 pb-4 pt-6 text-lg font-semibold">Recently handled</h2>
        <div className="border-t border-border">
          <TableSkeleton
            headers={["w-16", "w-16", "w-14", "w-14", "w-36"]}
            rows={5}
            min="min-w-[720px]"
            rowPad="py-4"
            columns={[["w-36"], ["w-32"], ["w-16"], ["h-6 w-16 rounded-full"], ["w-40"]]}
          />
        </div>
      </section>
    </Busy>
  );
}
