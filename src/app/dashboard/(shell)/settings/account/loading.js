import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { FieldSkeleton, SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

const card = "overflow-hidden rounded-2xl border border-border bg-background";

// Update number/email: the email card (read only) and the phone number card with its form.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-3xl space-y-6">
      <SettingsHeaderSkeleton title="Update number/email" description="The details you sign in with and that we use to reach you." />

      <section className={card}>
        <div className="space-y-2 border-b border-border px-6 py-5">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="space-y-3 p-6">
          <Skeleton className="h-5 w-64 max-w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </section>

      <section className={card}>
        <div className="space-y-2 border-b border-border px-6 py-5">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-[28rem] max-w-full" />
        </div>
        <div className="space-y-5 p-6">
          <FieldSkeleton label="w-28" />
          <div className="flex justify-end">
            <Skeleton className="h-11 w-36 rounded-lg" />
          </div>
        </div>
      </section>
    </Busy>
  );
}
