import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SearchBarSkeleton, StatTileSkeleton, TableCardSkeleton, wide } from "@/components/skeletons/dashboard-core";

const columns = [{ label: "Student" }, { label: "Course" }, { label: "Joined" }, { label: "Progress" }];

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTileSkeleton label="Students" />
        <StatTileSkeleton label="Enrollments" />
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
              return (
                <div className="space-y-1.5">
                  <Skeleton className="h-5" style={{ width: wide(r, 40, 30, 11) }} />
                  <Skeleton className="h-4 w-48 max-w-full" />
                </div>
              );
            case "Course":
              return <Skeleton className="h-5" style={{ width: wide(r, 55, 40) }} />;
            case "Joined":
              return <Skeleton className="h-5 w-24" />;
            default:
              return (
                <div className="w-44">
                  <Skeleton className="h-1.5 w-full rounded-full" />
                  <Skeleton className="mt-2 h-3 w-32" />
                </div>
              );
          }
        }}
      />
    </Busy>
  );
}
