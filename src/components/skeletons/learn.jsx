import { Skeleton } from "@/components/ui/skeleton";

// Pieces shared by the student area's loading skeletons (src/app/learn/(shell)).

// A course card like the ones on the student home page: thumbnail, badge, title, creator, counts, button.
export function LearnCourseCard() {
  return (
    <li className="flex flex-col rounded-2xl border border-border bg-background p-3">
      <Skeleton className="aspect-video w-full rounded-xl" />
      <div className="mt-2 flex justify-end">
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <Skeleton className="mt-1 h-5 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/3" />
      <Skeleton className="mt-2 h-3 w-5/6" />
      <Skeleton className="mt-4 h-10 w-full rounded-lg" />
    </li>
  );
}

// A section card of the course page: round mark, "1. Title", counts, chevron, then its lesson rows.
export function LearnSectionCard({ lessons = 3 }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3.5 px-4 py-3.5">
        <Skeleton className="size-7 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
        <Skeleton className="size-5 shrink-0" />
      </div>
      <ul>
        {Array.from({ length: lessons }, (_, i) => (
          <li key={i} className="flex items-center gap-3.5 px-4 py-3">
            <Skeleton className="ml-0.5 size-6 shrink-0 rounded-full" />
            <Skeleton className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4" style={{ width: `${45 + ((i * 17) % 30)}%` }} />
              <Skeleton className="h-3 w-24" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
