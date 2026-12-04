import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { PillSkeleton, SearchBarSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Title" }, { label: "Price" }, { label: "Active Users" }, { label: "Start Date" }, { label: "Status" }, { label: "Actions", right: true }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl">
      <TableCardSkeleton
        columns={columns}
        rows={6}
        minWidth={860}
        top={
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-4 pt-6">
              <div>
                <div className="flex flex-wrap items-center gap-4">
                  <h1 className="text-2xl font-semibold tracking-tight">Offers</h1>
                  <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Skeleton className="h-6 w-11 rounded-full" />
                    Show free offers
                  </div>
                </div>
                <Skeleton className="mt-2 h-4 w-40" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-36 rounded-lg" />
                <Skeleton className="size-11 rounded-lg" />
              </div>
            </div>
            <SearchBarSkeleton className="px-6 pb-5" />
          </>
        }
        cell={(r, c) => {
          switch (c.label) {
            case "Title":
              return <Skeleton className="h-6" style={{ width: wide(r, 55, 40) }} />;
            case "Price":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-4 w-14" />
                </div>
              );
            case "Active Users":
              return <Skeleton className="h-5 w-8" />;
            case "Start Date":
              return <Skeleton className="h-5 w-28" />;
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
