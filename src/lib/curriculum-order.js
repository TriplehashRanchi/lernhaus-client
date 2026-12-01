import { db } from "@/lib/db";

const CHANGED = "This course has changed. Refresh the page and try again.";

// The two lists hold the same ids, each exactly once.
function sameIds(sent, stored) {
  return sent.length === stored.length && new Set(sent).size === sent.length && sent.every((id) => stored.includes(id));
}

// Saves the order of a course after its sections or chapters were dragged. `layout` is every section,
// top to bottom, with the ids of its chapters: [{ id, lessonIds: [] }]. A chapter may have moved to
// another section. It must name exactly what the course holds, so an out-of-date page cannot lose or
// pull in anything.
export async function saveCourseOrder({ creatorId, courseId, layout }) {
  const course = await db.course.findFirst({ where: { id: String(courseId ?? ""), creatorId }, select: { id: true } });
  if (!course) return { error: "This course no longer exists." };

  const valid = Array.isArray(layout) && layout.every((s) => typeof s?.id === "string" && Array.isArray(s.lessonIds) && s.lessonIds.every((id) => typeof id === "string"));
  if (!valid) return { error: CHANGED };

  const modules = await db.module.findMany({
    where: { courseId: course.id },
    select: { id: true, position: true, lessons: { select: { id: true, position: true } } },
  });
  const lessons = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id })));
  const sectionsMatch = sameIds(layout.map((s) => s.id), modules.map((m) => m.id));
  const chaptersMatch = sameIds(layout.flatMap((s) => s.lessonIds), lessons.map((l) => l.id));
  if (!sectionsMatch || !chaptersMatch) return { error: CHANGED };

  // Only what actually moved is written.
  const moduleById = new Map(modules.map((m) => [m.id, m]));
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const writes = layout.flatMap((section, position) => [
    ...(moduleById.get(section.id).position === position ? [] : [db.module.update({ where: { id: section.id }, data: { position } })]),
    ...section.lessonIds.flatMap((id, at) => {
      const before = lessonById.get(id);
      return before.moduleId === section.id && before.position === at ? [] : [db.lesson.update({ where: { id }, data: { moduleId: section.id, position: at } })];
    }),
  ]);
  if (writes.length) await db.$transaction(writes);
  return { ok: true };
}
