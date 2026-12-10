import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { FieldSkeleton, SettingsHeaderSkeleton } from "@/components/skeletons/settings-admin";

const card = "rounded-2xl border border-border bg-background";

function Form() {
  return (
    <div className="space-y-5">
      <section className={`${card} flex flex-wrap items-center gap-6 p-6`}>
        <Skeleton className="size-28 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2.5">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Skeleton className="h-9 w-32 rounded-lg" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
      </section>
      <section className={`${card} space-y-5 p-6`}>
        <Skeleton className="h-6 w-32" />
        <FieldSkeleton label="w-24" />
        <FieldSkeleton label="w-44" />
        <FieldSkeleton label="w-14" />
      </section>
      <div className="flex items-center justify-end gap-4">
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>
    </div>
  );
}

// Personal information: photo card, basic details (name, phone, email) and the Save button. `bare`: only the form,
// for while the page's own heading is already shown.
export default function Loading({ bare = false }) {
  if (bare) return <Busy><Form /></Busy>;
  return (
    <Busy className="mx-auto max-w-3xl space-y-6">
      <SettingsHeaderSkeleton title="Personal information" description="How you appear to coaches and other students." backLabel="My account" />
      <Form />
    </Busy>
  );
}
