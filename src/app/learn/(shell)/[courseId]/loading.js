import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { LearnSectionCard } from "@/components/skeletons/learn";

// One course for a student: gradient banner (title, creator, stats, progress, button, thumbnail), then the
// course content list with the "About this course" card beside it.
export default function Loading() {
  return (
    <Busy className="mx-auto max-w-6xl">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 shadow-lg sm:p-8">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <Skeleton className="h-9 w-3/4 bg-white/25 sm:h-10" />
            <Skeleton className="mt-3 h-4 w-40 bg-white/20" />
            <div className="mt-4 flex flex-wrap gap-2">
              <Skeleton className="h-7 w-44 rounded-full bg-white/20" />
              <Skeleton className="h-7 w-24 rounded-full bg-white/20" />
            </div>
            <div className="mt-6 max-w-md space-y-2">
              <Skeleton className="h-3 w-32 bg-white/20" />
              <Skeleton className="h-2.5 w-full rounded-full bg-white/20" />
            </div>
            <Skeleton className="mt-6 h-12 w-48 rounded-xl bg-white/80" />
          </div>
          <div className="hidden overflow-hidden rounded-2xl bg-white/10 shadow-xl ring-1 ring-white/25 lg:block">
            <Skeleton className="aspect-video w-full rounded-none bg-white/20" />
          </div>
        </div>
      </section>

      <div className="course-content-grid mt-8 grid items-start gap-6">
        <section className="min-w-0">
          <h2 className="mb-4 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            <Skeleton className="size-5 rounded-full" /> Course content
          </h2>
          <div className="space-y-3">
            <LearnSectionCard lessons={4} />
            <LearnSectionCard lessons={3} />
            <LearnSectionCard lessons={3} />
          </div>
        </section>
        <aside className="hidden space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:block">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </aside>
      </div>
    </Busy>
  );
}
