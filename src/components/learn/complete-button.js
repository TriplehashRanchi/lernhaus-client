"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { CompletionDialog } from "@/components/learn/completion-dialog";
import { Spinner } from "@/components/ui/spinner";
import { setLessonComplete } from "@/app/learn/actions";

// "Mark as complete" toggle. It saves right away. Marking a lesson complete moves the student on to
// the next open lesson; on the last one (or when the next is still locked) the page just refreshes so
// the progress bar and the curriculum tick update.
export function CompleteButton({ courseId, lessonId, initialDone }) {
  const router = useRouter();
  const [done, setDone] = useState(initialDone);
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    setError("");
    const want = !done;
    startTransition(async () => {
      let res;
      try {
        res = await setLessonComplete({ courseId, lessonId, done: want });
      } catch {
        res = { error: "We could not save that. Check your connection and try again." };
      }
      if (res?.ok) {
        setDone(want);
        if (want && res.finished) {
          // Every lesson is done: celebrate here, with the certificate if the creator offers one.
          setCelebrate({ name: res.studentName, course: res.courseTitle, thumbnail: res.courseThumbnail, lessons: res.lessonCount, durationMin: res.durationMin, code: res.certificateCode });
          router.refresh();
        } else if (want && res.nextLessonId) router.push(`/learn/${courseId}/${res.nextLessonId}`);
        else router.refresh();
      } else {
        setError(res?.error ?? "We could not save that. Please try again.");
      }
    });
  }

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
      <CompletionDialog info={celebrate} onClose={() => setCelebrate(null)} />
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
