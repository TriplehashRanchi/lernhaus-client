import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { SwitchSkeleton, TableSkeleton, w } from "@/components/skeletons/dashboard-growth";

// Affiliate settings: an explanation, then one row per offer with its switch, commission percent and what an
// affiliate earns. The title and tabs come from the layout.
export default function AffiliateSettingsLoading() {
  return (
    <Busy>
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-full max-w-3xl" />
          <Skeleton className="h-4 w-2/3 max-w-xl" />
        </div>
        <TableSkeleton
          label="Offers"
          headers={["Offer", "Affiliates", "Commission", "Affiliate earns"]}
          rows={4}
          minWidth={720}
          widths={["", "w-36", "w-72", ""]}
          cell={(c, r) => {
            if (c === 0)
              return (
                <div className="space-y-2">
                  <Skeleton className="h-5" style={{ width: w(r, 45, 35) }} />
                  <Skeleton className="h-4 w-20" />
                </div>
              );
            if (c === 1) return <SwitchSkeleton />;
            if (c === 2)
              return (
                <div className="flex items-center gap-2">
                  <Skeleton className="h-10 w-24 rounded-lg" />
                  <span className="font-semibold">%</span>
                </div>
              );
            return <Skeleton className="h-4 w-24" />;
          }}
        />
      </div>
    </Busy>
  );
}
