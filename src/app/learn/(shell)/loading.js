import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { LearnCourseCard } from "@/components/skeletons/learn";

// Student home: "My courses", search box, grid of course cards.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-border bg-background">
      <div className="px-6 pb-4 pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pick up where you left off.</p>
      </div>
      <div className="px-6 pb-5">
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
      <ul className="grid gap-5 border-t border-border p-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <LearnCourseCard key={i} />
        ))}
      </ul>
    </Busy>
  );
}
