import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { PersonCell, SquareButtonSkeleton, TableSkeleton } from "@/components/skeletons/dashboard-growth";

// All affiliates: the invite button on the right, then the table with code, date, status and an actions button. The
// title and tabs come from the layout.
export default function AffiliatePeopleLoading() {
  return (
    <Busy>
      <div className="space-y-4">
        <div className="flex justify-end">
          <Skeleton className="h-11 w-40 rounded-lg" />
        </div>
        <TableSkeleton
          label="All affiliates"
          headers={["Name", "Code", "Invited", "Status", "Actions"]}
          rows={5}
          minWidth={760}
          cell={(c, r) => {
            if (c === 0) return <PersonCell r={r} />;
            if (c === 1) return <Skeleton className="h-4 w-20" />;
            if (c === 2) return <Skeleton className="h-4 w-24" />;
            if (c === 3) return <Skeleton className="h-6 w-16 rounded-full" />;
            return (
              <div className="flex justify-end">
                <SquareButtonSkeleton />
              </div>
            );
          }}
        />
      </div>
    </Busy>
  );
}
