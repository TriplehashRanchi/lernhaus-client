import { Skeleton } from "@/components/ui/skeleton";
import { Busy } from "@/components/ui/page-skeletons";
import { DeleteHeading } from "@/components/account/delete-heading";

function Body() {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
      <div>
        <div className="space-y-3 rounded-2xl bg-red-50 p-7">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full" />
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 pt-1">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
        <Skeleton className="mt-6 h-12 w-64 rounded-xl" />
      </div>
      <div className="space-y-3 rounded-2xl border border-border bg-background p-7">
        <Skeleton className="size-12 rounded-full" />
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  );
}

// Delete account: the red card, the button and the "Just want a break?" card. `bare`: without the heading.
export default function Loading({ bare = false }) {
  if (bare) return <Busy><Body /></Busy>;
  return (
    <Busy className="mx-auto max-w-5xl space-y-8">
      <DeleteHeading />
      <Body />
    </Busy>
  );
}
