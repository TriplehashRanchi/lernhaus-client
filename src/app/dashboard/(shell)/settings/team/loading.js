import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { FieldSkeleton, SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

const card = "overflow-hidden rounded-2xl border border-border bg-background";

// Team: the add form (email, Admin box, module ticks) and the list of members.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-3xl space-y-6">
      <SettingsHeaderSkeleton title="Team" description="Let other people run your dashboard with their own login. Payout details and withdrawals always stay with you." />
      <section className={card}>
        <div className="space-y-2 border-b border-border px-6 py-5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="space-y-5 p-6">
          <FieldSkeleton label="w-24" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-11 w-36 rounded-lg" />
        </div>
      </section>
      <section className={card}>
        <div className="space-y-2 border-b border-border px-6 py-5">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center justify-between gap-4 border-b border-border p-6 last:border-b-0">
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-7 w-28 rounded-lg" />
          </div>
        ))}
      </section>
    </Busy>
  );
}
