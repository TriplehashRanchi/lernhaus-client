import { db } from "@/lib/db";
import { sectionAccess } from "@/lib/drip";

// Everything the student pages need about one course, or null when the user has no access.
// Access rule: an enrollment must exist and the course must be published. Anything else looks
// like a missing page.
export async function loadLearning(userId, courseId) {
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
    include: {
      course: {
        include: {
          creator: { select: { displayName: true } },
          modules: {
            orderBy: { position: "asc" },
            include: {
              lessons: {
                orderBy: { position: "asc" },
                select: { id: true, title: true, type: true, durationSec: true },
              },
            },
          },
        },
      },
    },
  });
  if (!enrollment || enrollment.course.status !== "PUBLISHED") return null;
  const course = enrollment.course;

  const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const rows = await db.lessonProgress.findMany({
    where: { userId, lessonId: { in: lessonIds } },
    select: { lessonId: true },
  });
  const completed = new Set(rows.map((r) => r.lessonId));

  const access = sectionAccess({
    dripType: course.dripType,
    sections: course.modules.map((m) => ({ dripAfterDays: m.dripAfterDays, dripAt: m.dripAt, lessonIds: m.lessons.map((l) => l.id) })),
    enrolledAt: enrollment.createdAt,
    completed,
  });
  const sections = course.modules.map((m, i) => ({
    id: m.id,
    title: m.title,
    access: access[i],
    lessons: m.lessons.map((l) => ({ ...l, done: completed.has(l.id), locked: !access[i].unlocked, sectionId: m.id })),
  }));
  const flat = sections.flatMap((s) => s.lessons);
  const next = flat.find((l) => !l.done && !l.locked) ?? null;
  return {
    course,
    sections,
    flat,
    total: flat.length,
    doneCount: flat.filter((l) => l.done).length,
    // The lesson to open from "Start" / "Continue": the first unfinished one that is open.
    next,
  };
}
