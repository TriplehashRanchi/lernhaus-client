import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

export default function Loading() {
  return (
    <Busy className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SettingsHeaderSkeleton title="Payment history" description="Every payment you add to your wallet is listed here." backLabel="Usage & billing" />
        <Skeleton className="h-10 w-40 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </Busy>
  );
}
