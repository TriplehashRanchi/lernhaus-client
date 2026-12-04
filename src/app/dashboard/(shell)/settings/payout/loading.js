import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

// Payment details: one card holding the saved bank account (icon, details, Edit button), a status strip and a note.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-3xl space-y-6">
      <SettingsHeaderSkeleton title="Payment details" description="Where we send the money you earn from your sales." />

      <div className="rounded-2xl border border-border bg-background p-5">
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border p-5">
            <div className="flex min-w-0 items-start gap-4">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="space-y-2.5">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-36" />
              </div>
            </div>
            <Skeleton className="h-10 w-20 rounded-lg" />
          </div>
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
        <div className="mt-4 space-y-1.5">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    </Busy>
  );
}
