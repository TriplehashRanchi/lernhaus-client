import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

function List() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <Skeleton className="h-16 w-24 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-5 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Purchase history: the heading and three purchase cards. `bare`: only the cards.
export default function Loading({ bare = false }) {
  if (bare) return <Busy><List /></Busy>;
  return (
    <Busy className="mx-auto max-w-3xl space-y-6">
      <SettingsHeaderSkeleton title="Purchase history" description="Everything you bought, newest first. Open one for its details." backLabel="My account" />
      <List />
    </Busy>
  );
}
