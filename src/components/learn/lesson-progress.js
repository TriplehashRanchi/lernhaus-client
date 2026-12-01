"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { CompletionDialog } from "@/components/learn/completion-dialog";
import { setLessonComplete } from "@/app/learn/actions";

const Ctx = createContext(null);

// Holds the "is this lesson done" state for the lesson being watched, so the Mark as complete button
// and the video player (which completes the lesson when it ends) share one answer. Also shows the
// congratulations popup when the last lesson of a course is finished. Draws nothing of its own
// except that popup, so it can wrap the page without changing the layout.
export function LessonProgressProvider({ courseId, lessonId, initialDone, children }) {
  const router = useRouter();
  const [done, setDone] = useState(initialDone);
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState(null);
  const [pending, startTransition] = useTransition();
  // The latest values, for callbacks that run later (a video ending) and must not use stale ones.
  const live = useRef({ done, pending });
  useEffect(() => {
    live.current = { done, pending };
  });

  const run = useCallback(
    (want, auto) => {
      setError("");
      startTransition(async () => {
        let res;
        try {
          res = await setLessonComplete({ courseId, lessonId, done: want });
        } catch {
          res = { error: "We could not save that. Check your connection and try again." };
        }
        if (!res?.ok) {
          setError(res?.error ?? "We could not save that. Please try again.");
          return;
        }
        setDone(want);
        if (want && res.finished) {
          // Every lesson is done: celebrate here, with the certificate if the creator offers one.
          setCelebrate({ name: res.studentName, course: res.courseTitle, thumbnail: res.courseThumbnail, lessons: res.lessonCount, durationMin: res.durationMin, code: res.certificateCode });
          router.refresh();
        } else if (want && res.nextLessonId) {
          const next = `/learn/${courseId}/${res.nextLessonId}`;
          if (auto) {
            // A video that just ended: stay put so the student can look around, and offer the next lesson.
            toast.success("Lesson completed", { action: { label: "Next lesson", onClick: () => router.push(next) } });
            router.refresh();
          } else router.push(next);
        } else {
          if (want && auto) toast.success("Lesson completed");
          router.refresh();
        }
      });
    },
    [courseId, lessonId, router]
  );

  const value = {
    done,
    pending,
    error,
    toggle: () => run(!live.current.done, false),
    // Called when the video ends. Does nothing when the lesson is already complete.
    completeFromVideo: () => {
      if (live.current.done || live.current.pending) return;
      run(true, true);
    },
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      <CompletionDialog info={celebrate} onClose={() => setCelebrate(null)} />
    </Ctx.Provider>
  );
}

export function useLessonProgress() {
  return useContext(Ctx);
}
