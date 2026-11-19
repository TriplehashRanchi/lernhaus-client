import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";

// Shown while the next lesson loads. It has the same shape as the lesson page (video area, title
// bar, lesson list), so moving between lessons feels like the content changing, not the page
// going blank.
export default function Loading() {
  return (
    <div className="flex flex-1 flex-col bg-surface lg:fixed lg:inset-x-0 lg:bottom-0 lg:top-[73px] lg:flex-none lg:flex-row lg:overflow-hidden">
      <main className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        <div className="flex aspect-video w-full items-center justify-center bg-slate-950 lg:aspect-auto lg:min-h-0 lg:flex-1">
          <Spinner size={28} label="Loading the lesson" className="text-white/70" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-background px-4 py-3">
          <Skeleton className="h-7 w-2/3 max-w-md" />
          <Skeleton className="h-10 w-40 rounded-lg" />
        </div>
      </main>
      <aside aria-hidden className="lesson-aside space-y-4 border-t border-slate-200 bg-white p-4 lg:h-full lg:overflow-hidden lg:border-l lg:border-t-0">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
      </aside>
    </div>
  );
}
