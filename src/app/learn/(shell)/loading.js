import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { LearnCourseCard } from "@/components/skeletons/learn";

// Student home: "My courses", search box, filter chips, grid of course cards.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
      <Skeleton className="mt-6 h-11 w-full rounded-lg" />
      <div className="mt-3 flex flex-wrap gap-2">
        {["w-12", "w-24", "w-24", "w-24"].map((w, i) => (
          <Skeleton key={i} className={`h-8 rounded-full ${w}`} />
        ))}
      </div>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <LearnCourseCard key={i} />
        ))}
      </ul>
    </Busy>
  );
}
