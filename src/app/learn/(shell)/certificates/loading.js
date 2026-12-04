import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// My certificates: a grid of cards, each with the certificate preview, course, creator and the two buttons.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight">My certificates</h1>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <li key={i} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
            <div className="p-3 pb-0">
              <Skeleton className="aspect-[1.414/1] w-full rounded-lg" />
            </div>
            <div className="flex flex-1 flex-col p-4">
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
