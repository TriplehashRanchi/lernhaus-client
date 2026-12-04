import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { PersonCell, TableSkeleton, w } from "@/components/skeletons/dashboard-growth";

// Affiliate sales: search, date range and export, three totals, and the table. The title and tabs come from the layout.
export default function AffiliateSalesLoading() {
  return (
    <Busy>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-12 min-w-64 flex-1 rounded-lg" />
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-12 w-40 rounded-lg" />
            <span className="text-muted-foreground">to</span>
            <Skeleton className="h-12 w-40 rounded-lg" />
            <Skeleton className="h-12 w-20 rounded-lg" />
          </div>
          <Skeleton className="h-12 w-36 rounded-lg" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {["Sales by Affiliates", "Sales Amount", "Affiliates Commission"].map((label) => (
            <div key={label} className="rounded-2xl border border-border bg-background p-5">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              <Skeleton className="mt-3 h-8 w-28" />
            </div>
          ))}
        </div>

        <TableSkeleton
          label="Affiliate sales"
          headers={["Name", "Contact", "Link clicks", "No. of Sales", "Sales Amount", "Commission Earned"]}
          rows={5}
          minWidth={860}
          cell={(c, r) => {
            if (c === 0) return <PersonCell r={r} />;
            if (c === 1) return <Skeleton className="h-4" style={{ width: w(r, 60, 30) }} />;
            return <Skeleton className="h-4 w-16" />;
          }}
        />
      </div>
    </Busy>
  );
}
