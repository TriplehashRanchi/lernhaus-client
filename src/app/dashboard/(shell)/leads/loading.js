import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { TableCardSkeleton } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Name" }, { label: "Email" }, { label: "Phone" }, { label: "Received" }, { label: "Status" }, { label: "Actions", right: true }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>
      <TableCardSkeleton columns={columns} rows={5} minWidth={860} rowPad="py-4" cell={() => <Skeleton className="h-5 w-28" />} />
    </Busy>
  );
}
