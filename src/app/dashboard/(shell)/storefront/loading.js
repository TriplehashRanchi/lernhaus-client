import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Storefront: the card with its title and Edit button, the "storefront is active" banner and the share-link box.
export default function StorefrontLoading() {
  return (
    <Busy className="w-full">
      <section className="rounded-2xl border border-border bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Storefront</h1>
          <Skeleton className="h-10 w-36 rounded-lg" />
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-border">
          <div className="flex items-center gap-4 p-4 sm:p-5">
            <Skeleton className="size-14 shrink-0 rounded-full" />
            <div className="min-w-0 space-y-2">
              <Skeleton className="h-6 w-64 max-w-full" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
          </div>

          <div className="border-t border-border px-4 py-6 sm:px-5 sm:py-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-10">
              <p className="shrink-0 text-lg font-medium lg:w-48 lg:text-center">Share storefront link</p>
              <Skeleton className="h-14 min-w-0 flex-1 rounded-lg" />
            </div>
          </div>
        </div>
      </section>
    </Busy>
  );
}
