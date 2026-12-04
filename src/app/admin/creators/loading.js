import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { AdminTitle, TableSkeleton } from "@/components/skeletons/settings-admin";

// Payout details: title, the two filter pills and a table of creators (creator, bank details, status, decision).
export default function Loading() {
  return (
    <Busy className="space-y-5">
      <AdminTitle>Payout details</AdminTitle>

      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-52 rounded-full" />
        <Skeleton className="h-9 w-14 rounded-full" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <TableSkeleton
          headers={["w-16", "w-36", "w-14", "w-16"]}
          rows={3}
          columns={[
            ["h-5 w-40", "w-48", "w-32"],
            ["w-60", "w-52", "w-44", "w-56", "w-36"],
            ["h-6 w-20 rounded-full"],
            ["h-10 w-52 rounded-lg"],
          ]}
        />
      </section>
    </Busy>
  );
}
