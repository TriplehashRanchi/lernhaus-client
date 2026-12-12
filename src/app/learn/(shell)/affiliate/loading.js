import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Affiliate: one creator block with six figure cards, a link card, the sales table and the payment details.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Affiliate</h1>
      <section className="sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
        <div className="pb-3 sm:px-6 sm:py-4">
          <Skeleton className="h-6 w-48" />
        </div>

        <div className="grid grid-cols-2 gap-3 border-border pb-5 sm:grid-cols-3 sm:border-t sm:px-6 sm:py-5 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="rounded-xl border border-border bg-background p-4">
              <div className="flex items-center gap-2">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <Skeleton className="h-4 w-14" />
              </div>
              <Skeleton className="mt-3 h-8 w-20" />
            </div>
          ))}
        </div>

        <div className="border-border pb-5 sm:border-t sm:px-6 sm:py-5">
          <h3 className="font-semibold">Your links</h3>
          <div className="mt-3 rounded-xl border border-border bg-background p-4">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="mt-2 h-4 w-80 max-w-full" />
            <div className="mt-2 flex items-center gap-2">
              <Skeleton className="h-9 flex-1 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
          </div>
        </div>

        <div className="mb-5 overflow-hidden rounded-xl border border-border bg-background sm:rounded-none sm:border-0 sm:border-t sm:bg-transparent sm:mb-0">
          <h3 className="px-4 pt-5 font-semibold sm:px-6">Your sales</h3>
          <div className="overflow-x-auto pt-3">
            <div className="min-w-[640px] text-sm">
              <div className="flex items-center gap-4 border-y border-border px-6 py-3">
                <Skeleton className="h-4 w-1/4" />
                <Skeleton className="h-4 w-1/5" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
              </div>
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex items-center gap-4 border-b border-border px-6 py-3 last:border-0">
                  <div className="w-1/4 space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-4 w-1/5" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-background sm:rounded-none sm:border-0 sm:border-t sm:bg-transparent sm:px-6 sm:py-5">
          <h3 className="font-semibold">Payment details</h3>
          <Skeleton className="mb-4 mt-2 h-4 w-72 max-w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <Skeleton className="mt-4 h-10 w-24 rounded-lg" />
        </div>
      </section>
    </Busy>
  );
}
