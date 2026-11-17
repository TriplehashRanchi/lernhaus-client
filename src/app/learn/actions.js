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
  return { ok: true, done: Boolean(done) };
}
