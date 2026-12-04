import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { PillSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Course" }, { label: "Status" }, { label: "Total sent" }, { label: "Created" }, { label: <span className="sr-only">Actions</span>, key: "Actions", right: true }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Certificates</h1>
        <Skeleton className="h-10 w-44 rounded-lg" />
      </div>
      <TableCardSkeleton
        columns={columns}
        rows={4}
        minWidth={720}
        rowPad="py-4"
        cell={(r, c) => {
          switch (c.label) {
            case "Course":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5" style={{ width: wide(r, 55, 40) }} />
                  <Skeleton className="h-4 w-48 max-w-full" />
                </div>
              );
            case "Status":
              return <PillSkeleton />;
            case "Total sent":
              return <Skeleton className="h-5 w-8" />;
            case "Created":
              return <Skeleton className="h-5 w-24" />;
            default:
              return <Skeleton className="ml-auto h-9 w-9 rounded-lg" />;
          }
        }}
      />
    </Busy>
  );
}
