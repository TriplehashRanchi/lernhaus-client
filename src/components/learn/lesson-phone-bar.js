import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

// The bar at the bottom of a lesson on a phone, like the mobile app's: Previous on the left, "Mark as complete" in the
// middle and Next on the right. Tablet and desktop have the button beside the lesson tabs and no bar (sm:hidden).
// A side with no lesson keeps its space, so the middle button stays in the middle.
export function LessonPhoneBar({ prevHref, nextHref, children }) {
  const side = "inline-flex h-11 min-w-20 items-center gap-0.5 text-sm font-semibold text-slate-700 active:opacity-60";
  return (
    <nav aria-label="Lesson" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-background px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 sm:hidden">
      <div className="flex items-center justify-between gap-2">
        {prevHref ? (
          <Link href={prevHref} className={side}>
            <ChevronLeft className="h-5 w-5" aria-hidden /> Prev
          </Link>
        ) : (
          <span className="min-w-20" />
        )}
        {children}
        {nextHref ? (
          <Link href={nextHref} className={`${side} justify-end`}>
            Next <ChevronRight className="h-5 w-5" aria-hidden />
          </Link>
        ) : (
          <span className="min-w-20" />
        )}
      </div>
    </nav>
  );
}
