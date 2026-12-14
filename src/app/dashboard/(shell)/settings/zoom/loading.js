import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-3xl space-y-6">
      <SettingsHeaderSkeleton title="Zoom" description="Connect your own Zoom account. Workshops you schedule with in-built Zoom are created on it, with you as the host." />
      <div className="space-y-4 rounded-2xl border border-border bg-background p-6">
        <Skeleton className="h-16 w-full rounded-xl" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>
    </Busy>
  );
}
