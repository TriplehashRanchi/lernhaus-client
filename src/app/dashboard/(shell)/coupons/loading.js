import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { PillSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Code" }, { label: "Works on" }, { label: "Used" }, { label: "Valid" }, { label: "Status" }, { label: <span className="sr-only">Actions</span>, key: "Actions", right: true }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Coupons</h1>
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
      <TableCardSkeleton
        columns={columns}
        rows={5}
        minWidth={860}
        rowPad="py-4"
        cell={(r, c) => {
          switch (c.label) {
            case "Code":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-4 w-20" />
                </div>
              );
            case "Works on":
              return <Skeleton className="h-5" style={{ width: wide(r, 50, 40) }} />;
            case "Used":
              return <Skeleton className="h-5 w-12" />;
            case "Valid":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-36" />
                </div>
              );
            case "Status":
              return <PillSkeleton />;
            default:
              return <Skeleton className="ml-auto h-9 w-9 rounded-lg" />;
          }
        }}
      />
    </Busy>
  );
}
