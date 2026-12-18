import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SearchBarSkeleton, StatTileSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Student" }, { label: "Contact" }, { label: "Offers" }, { label: "Joined" }, { label: "Actions", right: true }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTileSkeleton label="Students" />
        <StatTileSkeleton label="Added by me" />
        <StatTileSkeleton label="Completed a course" />
      </div>
      <TableCardSkeleton
        columns={columns}
        rows={8}
        minWidth={820}
        top={<SearchBarSkeleton />}
        rowPad="py-4"
        cell={(r, c) => {
          switch (c.label) {
            case "Student":
              return <Skeleton className="h-5" style={{ width: wide(r, 40, 30, 11) }} />;
            case "Contact":
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-44 max-w-full" />
                  <Skeleton className="h-4 w-28" />
                </div>
              );
            case "Offers":
              return <Skeleton className="h-5" style={{ width: wide(r, 55, 40) }} />;
            case "Joined":
              return <Skeleton className="h-5 w-24" />;
            default:
              return (
                <div className="flex justify-end gap-2">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <Skeleton className="h-10 w-10 rounded-lg" />
                </div>
              );
          }
        }}
      />
    </Busy>
  );
}
