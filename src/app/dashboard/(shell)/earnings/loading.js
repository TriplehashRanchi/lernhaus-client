import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { PillSkeleton, StatTileSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const payoutColumns = [{ label: "Requested" }, { label: "Amount" }, { label: "Sent to" }, { label: "Status" }, { label: "Reference" }];
const ledgerColumns = [{ label: "Date" }, { label: "Details" }, { label: "Amount", right: true }, { label: "Withdrawable" }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Earnings</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTileSkeleton label="Available to withdraw" hint />
        <StatTileSkeleton label="Pending" hint />
        <StatTileSkeleton label="In review" hint />
        <StatTileSkeleton label="Paid out" />
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background p-5">
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Skeleton className="size-5 rounded" /> Withdraw your earnings
          </h2>
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
        </div>
        <Skeleton className="h-10 w-52 rounded-lg" />
      </section>

      <TableCardSkeleton
        title="Payouts"
        columns={payoutColumns}
        rows={3}
        minWidth={640}
        headSize=""
        headPad="py-3"
        rowPad="py-3.5"
        cell={(r, c) => {
          switch (c.label) {
            case "Requested":
              return <Skeleton className="h-5 w-36" />;
            case "Amount":
              return <Skeleton className="h-5 w-20" />;
            case "Sent to":
              return <Skeleton className="h-5" style={{ width: wide(r, 60, 30) }} />;
            case "Status":
              return <PillSkeleton />;
            default:
              return <Skeleton className="h-4 w-28" />;
          }
        }}
      />

      <TableCardSkeleton
        title="Transactions"
        columns={ledgerColumns}
        rows={7}
        minWidth={680}
        headSize=""
        headPad="py-3"
        rowPad="py-3.5"
        cell={(r, c) => {
          switch (c.label) {
            case "Date":
              return <Skeleton className="h-5 w-36" />;
            case "Details":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-3" style={{ width: wide(r, 45, 40) }} />
                </div>
              );
            case "Amount":
              return <Skeleton className="ml-auto h-5 w-20" />;
            default:
              return <Skeleton className="h-5 w-24" />;
          }
        }}
      />
    </Busy>
  );
}
