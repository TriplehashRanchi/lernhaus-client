import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { PillSkeleton, SearchBarSkeleton, StatTileSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Date" }, { label: "Buyer" }, { label: "Offer" }, { label: "Amount" }, { label: "Status" }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTileSkeleton label="Revenue" />
        <StatTileSkeleton label="Paid orders" />
        <StatTileSkeleton label="Refunded" />
      </div>
      <TableCardSkeleton
        columns={columns}
        rows={8}
        minWidth={900}
        top={<SearchBarSkeleton />}
        rowPad="py-4"
        cell={(r, c) => {
          switch (c.label) {
            case "Date":
              return <Skeleton className="h-5 w-36" />;
            case "Buyer":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5" style={{ width: wide(r, 40, 30, 11) }} />
                  <Skeleton className="h-4 w-44 max-w-full" />
                  <Skeleton className="h-4 w-28" />
                </div>
              );
            case "Offer":
              return <Skeleton className="h-5" style={{ width: wide(r, 55, 40) }} />;
            case "Amount":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-3 w-24" />
                </div>
              );
            default:
              return <PillSkeleton />;
          }
        }}
      />
    </Busy>
  );
}
