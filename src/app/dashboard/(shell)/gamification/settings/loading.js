import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { SwitchSkeleton, TableSkeleton, w } from "@/components/skeletons/dashboard-growth";

// Gamification settings: the title, the "show the leaderboard" switch card, and the Courses card with its search and
// a table of courses (status and switch).
export default function GamificationSettingsLoading() {
  return (
    <Busy className="mx-auto max-w-7xl">
      <div className="space-y-5">
        <h1 className="text-2xl font-semibold tracking-tight">Gamification Settings</h1>

        <div className="space-y-5">
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background px-6 py-5">
            <div>
              <h2 className="text-lg font-semibold">Show the leaderboard to students</h2>
              <p className="text-sm text-muted-foreground">They see each other as a first name and initial. Off, only you see the ranking.</p>
            </div>
            <SwitchSkeleton />
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-background">
            <div className="px-6 pb-4 pt-6">
              <h2 className="text-2xl font-semibold tracking-tight">Courses</h2>
              <p className="mt-1 text-sm text-muted-foreground">Switch gamification on for a course. Only what students do from then on earns points.</p>
              <Skeleton className="mt-4 h-12 w-full rounded-lg" />
            </div>
            <TableSkeleton
              headers={["Course", "Status", "Gamification"]}
              rows={4}
              minWidth={544}
              headPad="py-5"
              rowPad="py-5"
              widths={["", "w-40", "w-44 text-center"]}
              className="rounded-none border-0 border-t"
              cell={(c, r) => {
                if (c === 0) return <Skeleton className="h-6" style={{ width: w(r, 40, 35) }} />;
                if (c === 1) return <Skeleton className="h-6 w-20 rounded-full" />;
                return (
                  <div className="flex justify-center">
                    <SwitchSkeleton />
                  </div>
                );
              }}
            />
          </section>
        </div>
      </div>
    </Busy>
  );
}
