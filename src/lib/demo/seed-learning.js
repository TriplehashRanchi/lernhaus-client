import { db } from "@/lib/db";
import { newCertificateCode, studentDisplayName } from "@/lib/certificates";
import { sectionAccess } from "@/lib/drip";
import { MINUTE, ago, later } from "./seed-tools.js";

// What the students have learned: finished lessons spread over the time since they joined (only lessons that were open
// to them, drip included), and a certificate for everyone who finished a course that has one.

// The lessons open to a student right now, in course order, with the moment each one opened.
function openLessons(course, enrolledAt, now) {
  const all = new Set(course.lessonIds);
  const access = sectionAccess({ dripType: course.dripType, sections: course.sections, enrolledAt, completed: all, now });
  return course.sections.flatMap((s, i) => (access[i].unlocked ? s.lessonIds.map((id) => ({ id, openedAt: access[i].unlockAt ?? enrolledAt })) : []));
}

// How many lessons each enrolment has finished: the demo student's come from content.js, the sample students' are a
// mix of finished, part way and not started.
function lessonsDone({ enrollment, course, open, demoUserId, content, random }) {
  if (enrollment.userId === demoUserId) {
    const plan = content.demoStudent;
    return plan.finishes === course.slug ? open.length : Math.min(plan.lessonsDone?.[course.slug] ?? 0, open.length);
  }
  const roll = random();
  if (roll < 0.25) return open.length;
  if (roll < 0.35) return 0;
  return Math.floor(random() * open.length);
}

// Writes the progress and certificates. Returns every finished lesson { userId, courseId, lessonId, at } in the order
// it was finished, for the points.
export async function seedLearning({ content, catalog, creatorName, enrollments, users, demoUserId, now, random }) {
  const courses = new Map(catalog.courses.map((c) => [c.id, c]));
  const progress = [];
  const finished = [];
  const certificates = [];
  for (const enrollment of enrollments) {
    const course = courses.get(enrollment.courseId);
    const open = openLessons(course, enrollment.createdAt, now);
    const done = lessonsDone({ enrollment, course, open, demoUserId, content, random });
    const span = Math.max(now - enrollment.createdAt - 30 * MINUTE, 0);
    let previous = enrollment.createdAt;
    for (let k = 0; k < done; k++) {
      const spread = later(enrollment.createdAt, (span * (k + 1)) / (done + 1));
      const at = new Date(Math.min(Math.max(spread, later(open[k].openedAt, 30 * MINUTE), later(previous, 10 * MINUTE)), ago(now, MINUTE)));
      previous = at;
      progress.push({ userId: enrollment.userId, lessonId: open[k].id, completedAt: at });
      finished.push({ userId: enrollment.userId, courseId: course.id, lessonId: open[k].id, at });
    }
    if (done > 0 && done === course.lessonIds.length) {
      const template = catalog.templates.get(course.id);
      if (template?.active) {
        const user = users.get(enrollment.userId);
        certificates.push({
          code: newCertificateCode(),
          userId: enrollment.userId,
          courseId: course.id,
          studentName: studentDisplayName(user),
          courseTitle: course.title,
          creatorName,
          title: template.title,
          body: template.body,
          design: template.design,
          logoUrl: template.logoUrl ?? null,
          signatures: template.signatures,
          showId: template.uniqueId,
          issuedAt: previous,
        });
      }
    }
  }
  if (progress.length) await db.lessonProgress.createMany({ data: progress });
  if (certificates.length) await db.certificate.createMany({ data: certificates });
  return finished;
}
