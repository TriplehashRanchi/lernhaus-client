import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { AdminTitle, TableSkeleton } from "@/components/skeletons/settings-admin";

// Video usage: title, three figures, then one row per school.
export default function Loading() {
  return (
    <Busy className="space-y-5">
      <AdminTitle>Usage</AdminTitle>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <TableSkeleton
          headers={["w-16", "w-16", "w-20", "w-28", "w-20", "w-20", "w-24"]}
          rows={4}
          min="min-w-[960px]"
          columns={[["w-36", "w-44"], ["w-14"], ["w-16"], ["w-16"], ["w-16"], ["w-16"], ["w-16"]]}
        />
      </div>
    </Busy>
  );
}
