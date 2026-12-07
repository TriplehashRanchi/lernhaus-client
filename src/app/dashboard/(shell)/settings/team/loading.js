import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

const card = "overflow-hidden rounded-2xl border border-border bg-background";

// Team: the add-member bar, then the searchable table of members.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-4xl space-y-5">
      <SettingsHeaderSkeleton title="Team" description="Let other people run your dashboard with their own login. Payout details and withdrawals always stay with you." />
      <section className={`${card} flex flex-wrap items-center justify-between gap-4 px-6 py-5`}>
        <div className="space-y-2">
          <Skeleton className="h-6 w-60" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-11 w-36 rounded-lg" />
      </section>
      <section className={card}>
        <div className="space-y-3 px-6 pb-4 pt-6">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between gap-4 border-t border-border px-6 py-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <Skeleton className="h-5 w-48" />
            </div>
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        ))}
      </section>
    </Busy>
  );
}
