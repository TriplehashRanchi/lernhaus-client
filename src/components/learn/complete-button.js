"use client";

import { CheckCircle2 } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { useLessonProgress } from "@/components/learn/lesson-progress";

// "Mark as complete" toggle. It saves right away. Marking a lesson complete moves the student on to
// the next open lesson; on the last one (or when the next is still locked) the page just refreshes so
// the progress bar and the curriculum tick update. A video lesson also completes itself when the
// video ends (see VideoFrame). The state lives in LessonProgressProvider.
export function CompleteButton() {
  const { done, pending, error, toggle } = useLessonProgress();

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={done}
        className={
          done
            ? "inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-green-700 hover:bg-slate-50 disabled:opacity-60"
            : "inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        }
      >
        {pending ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
        {done ? "Completed" : "Mark as complete"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// The same button in the creator's "View as student" preview: it looks like a student's, but nothing is saved.
export function PreviewCompleteButton() {
  return (
    <button
      type="button"
      disabled
      title="Not saved in preview"
      className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white disabled:opacity-60"
    >
      <CheckCircle2 className="h-4 w-4" aria-hidden />
      Mark as complete
    </button>
  );
}
