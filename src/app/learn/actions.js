"use server";

import { requireUser } from "@/lib/auth";
import { setLessonCompleteFor } from "@/lib/learn-progress";

// Marks a lesson done or not done for the signed-in student (the rules are in lib/learn-progress.js).
export async function setLessonComplete({ courseId, lessonId, done }) {
  const user = await requireUser("/learn");
  return setLessonCompleteFor(user, { courseId, lessonId, done });
}
