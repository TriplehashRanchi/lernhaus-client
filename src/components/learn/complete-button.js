"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { setLessonComplete } from "@/app/learn/actions";

// "Mark as complete" toggle. It saves right away and refreshes the page so the progress bar and
// the curriculum tick update, and any section waiting on this one opens.
export function CompleteButton({ courseId, lessonId, initialDone }) {
  const router = useRouter();
  const [done, setDone] = useState(initialDone);
  const [error, setError] = useState("");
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
        router.refresh();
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
            ? "inline-flex h-11 items-center gap-2 rounded-lg border border-green-600 bg-green-50 px-5 text-sm font-semibold text-green-700 hover:bg-green-100 disabled:opacity-60"
            : "inline-flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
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
