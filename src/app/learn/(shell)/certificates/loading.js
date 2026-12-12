import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// My certificates: a grid of cards, each with the certificate preview, course, creator and the two buttons.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <div className="pb-4 sm:px-6 sm:pb-5 sm:pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">My certificates</h1>
        <p className="mt-1 text-sm text-muted-foreground">Open a certificate to download it, or copy its link to share.</p>
      </div>
      <ul className="grid gap-3 border-border sm:gap-5 sm:border-t sm:p-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <li key={i} className="flex flex-col rounded-2xl border border-border bg-background p-3">
            <Skeleton className="aspect-[1.414/1] w-full rounded-xl" />
            <div className="flex flex-1 flex-col px-1 pt-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="mt-2 h-4 w-2/3" />
              <div className="mt-auto flex items-center gap-2 pt-4">
                <Skeleton className="h-10 flex-1 rounded-xl" />
                <Skeleton className="size-10 rounded-xl" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Busy>
  );
}
