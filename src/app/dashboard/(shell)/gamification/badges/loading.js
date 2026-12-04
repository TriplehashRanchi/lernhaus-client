import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

// Badges: the card with its title, the Create Badge button and a grid of badge cards (icon, name, points, holders).
export default function BadgesLoading() {
  return (
    <Busy className="mx-auto max-w-7xl">
      <section className="rounded-2xl border border-border bg-background p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Badges</h1>
          <Skeleton className="h-11 w-40 rounded-lg" />
        </div>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="relative flex flex-col items-center rounded-2xl border border-border px-4 py-6 text-center">
              <Skeleton className="absolute right-3 top-3 size-9 rounded-lg" />
              <Skeleton className="size-28 rounded-full" />
              <Skeleton className="mt-4 h-5" style={{ width: `${6 + ((i * 3) % 5)}rem` }} />
              <Skeleton className="mt-2 h-4 w-32" />
              <Skeleton className="mt-2 h-3.5 w-28" />
            </li>
          ))}
        </ul>
      </section>
    </Busy>
  );
}
