import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { AdminTitle, TableSkeleton } from "@/components/skeletons/settings-admin";

// Orders: title, then one card with the search box on top and the orders table (date, buyer, offer, amount, status, refund).
export default function Loading() {
  return (
    <Busy className="space-y-5">
      <AdminTitle>Orders</AdminTitle>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="px-6 pb-5 pt-6">
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
        <div className="border-t border-border">
          <TableSkeleton
            headers={["w-12", "w-14", "w-28", "w-16", "w-14", "w-0"]}
            rows={8}
            min="min-w-[960px]"
            rowPad="py-3.5"
            columns={[
              ["w-36"],
              ["w-32", "w-44"],
              ["w-48", "w-28"],
              ["h-5 w-20", "w-52", "w-40"],
              ["h-6 w-16 rounded-full"],
              ["h-8 w-20 rounded-lg"],
            ]}
          />
        </div>
      </div>
    </Busy>
  );
}
