"use server";

import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";

// Marks a lesson done or not done for the signed-in student. The lesson must belong to a
// course they are enrolled in, and its section must be open (a locked lesson cannot be
// completed by calling this directly).
export async function setLessonComplete({ courseId, lessonId, done }) {
  const user = await requireUser("/learn");
  const data = await loadLearning(user.id, String(courseId ?? ""));
  const lesson = data?.flat.find((l) => l.id === String(lessonId ?? ""));
  if (!lesson) return { error: "This lesson was not found." };
  if (lesson.locked) return { error: "This lesson is not open yet." };

  if (done) {
    await db.lessonProgress.upsert({
      where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } },
      create: { userId: user.id, lessonId: lesson.id },
      update: {},
    });
  } else {
    await db.lessonProgress.deleteMany({ where: { userId: user.id, lessonId: lesson.id } });
  }
  if (!done) return { ok: true, done: false };

  // The next lesson, if there is one. When it is already open no second look is needed; only a
  // locked next lesson might have just been opened by this completion, so check that case again.
  const at = data.flat.findIndex((l) => l.id === lesson.id);
  let next = data.flat[at + 1] ?? null;
  if (next?.locked) {
    const fresh = await loadLearning(user.id, String(courseId ?? ""));
    next = fresh?.flat.find((l) => l.id === next.id) ?? null;
  }
  return { ok: true, done: true, nextLessonId: next && !next.locked ? next.id : null };
}
