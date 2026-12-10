import { db } from "@/lib/db";
import { loadLearning } from "@/lib/learn";
import { lockText } from "@/lib/drip";
import { signedEmbedUrl, syncVideoStatus } from "@/lib/bunny";
import { signedDownloadUrl } from "@/lib/r2";
import { sanitizeRichText } from "@/lib/rich-text";

// What the phone app reads, as plain objects. Each function is limited to one student: it only returns courses they
// are enrolled in, and the same rules as the website decide which sections are open. Only the fields the app shows
// are copied out, so nothing else on a row (the creator's notes, file paths, video ids) can leak.

export const stateOf = (done, total) => (total > 0 && done === total ? "completed" : done > 0 ? "in-progress" : "not-started");

// "My courses": every published course the student has, newest first, with how far along they are.
export async function myCourses(userId) {
  const enrollments = await db.enrollment.findMany({
    where: { userId, course: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: { course: { include: { creator: { select: { displayName: true } }, modules: { select: { lessons: { select: { id: true } } } } } } },
  });
  const lessonIds = enrollments.flatMap((e) => e.course.modules.flatMap((m) => m.lessons.map((l) => l.id)));
  const finished = await db.lessonProgress.findMany({ where: { userId, lessonId: { in: lessonIds } }, select: { lessonId: true } });
  const doneIds = new Set(finished.map((r) => r.lessonId));
  return enrollments.map(({ course }) => {
    const ids = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const done = ids.filter((id) => doneIds.has(id)).length;
    return {
      id: course.id,
      title: course.title,
      subtitle: course.subtitle ?? null,
      thumbnail: course.thumbnail ?? null,
      creatorName: course.creator.displayName,
      durationMin: course.durationMin ?? null,
      sections: course.modules.length,
      lessons: ids.length,
      done,
      percent: ids.length ? Math.round((done / ids.length) * 100) : 0,
      state: stateOf(done, ids.length),
    };
  });
}

// One course with its sections and lessons, or null when the student has no access to it.
export async function courseDetail(userId, courseId) {
  const data = await loadLearning(userId, String(courseId ?? ""));
  if (!data) return null;
  const { course, sections } = data;
  // The student's certificate for this course, once earned and not taken back (the website shows it when every lesson is done).
  const cert = await db.certificate.findUnique({ where: { userId_courseId: { userId, courseId: course.id } }, select: { code: true, revokedAt: true } });
  return {
    certificate: cert && !cert.revokedAt ? { code: cert.code, path: `/certificates/${cert.code}` } : null,
    course: {
      id: course.id,
      title: course.title,
      subtitle: course.subtitle ?? null,
      description: course.description ? sanitizeRichText(course.description) : null,
      thumbnail: course.thumbnail ?? null,
      creatorName: course.creator.displayName,
      durationMin: course.durationMin ?? null,
    },
    progress: { done: data.doneCount, total: data.total, percent: data.total ? Math.round((data.doneCount / data.total) * 100) : 0, state: stateOf(data.doneCount, data.total) },
    nextLessonId: data.next?.id ?? null,
    sections: sections.map((s) => ({
      id: s.id,
      title: s.title,
      locked: !s.access.unlocked,
      lockText: s.access.unlocked ? null : lockText(s.access),
      done: s.lessons.filter((l) => l.done).length,
      lessons: s.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        type: l.type,
        durationSec: l.durationSec ?? null,
        resources: l._count?.attachments ?? 0,
        done: l.done,
        locked: l.locked,
      })),
    })),
  };
}

const signed = async (path, name) => {
  if (!path) return null;
  try {
    return await signedDownloadUrl(path, 3600, name);
  } catch {
    return null; // a file that cannot be reached is shown as unavailable, it does not break the lesson
  }
};

// What the lesson shows, by type. The links work for an hour.
async function content(lesson) {
  if (lesson.type === "VIDEO") {
    // `origin` is the site address the video host expects as the page that shows the player (its allowed-domain list).
    const video = { kind: "video", provider: lesson.videoProvider ?? null, embedUrl: null, notice: null, origin: process.env.NEXT_PUBLIC_APP_URL ?? null };
    if (lesson.videoProvider === "BUNNY_STREAM" && lesson.videoRef) {
      let status = lesson.videoStatus;
      if (status !== "READY") status = await syncVideoStatus(lesson.id, lesson.videoRef);
      if (status === "FAILED") return { ...video, notice: "This video could not be processed. Please contact the creator." };
      if (status !== "READY") return { ...video, notice: "This video is still being prepared. Please check back in a few minutes." };
      return { ...video, embedUrl: await signedEmbedUrl(lesson.videoRef) };
    }
    if (lesson.videoProvider === "YOUTUBE" && lesson.videoRef) return { ...video, embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(lesson.videoRef)}?rel=0` };
    if (lesson.videoProvider === "VIMEO" && lesson.videoRef) return { ...video, embedUrl: `https://player.vimeo.com/video/${encodeURIComponent(lesson.videoRef)}` };
    return { ...video, notice: lesson.videoProvider === "CLOUDFLARE_STREAM" ? "This video is being prepared. Please check back soon." : "The creator has not added the video yet." };
  }
  if (lesson.type === "TEXT") return { kind: "text", html: lesson.contentHtml ? sanitizeRichText(lesson.contentHtml) : "" };
  if (lesson.type === "LINK") return { kind: "link", url: lesson.linkUrl ?? null };
  if (lesson.type === "ASSIGNMENT") {
    const assignment = await db.assignment.findUnique({ where: { lessonId: lesson.id }, select: { published: true } });
    return { kind: "assignment", published: Boolean(assignment?.published) };
  }
  // AUDIO, IMAGE and PDF are one private file each.
  return { kind: lesson.type.toLowerCase(), url: await signed(lesson.filePath), name: lesson.fileName ?? null, mime: lesson.fileMime ?? null, size: lesson.fileSize ?? null };
}

// One lesson, or null when the student has no access to its course. A closed lesson comes back with `locked` and
// the reason, and its content is never read from the database.
export async function lessonDetail(userId, lessonId) {
  const row = await db.lesson.findUnique({ where: { id: String(lessonId ?? "") }, select: { module: { select: { courseId: true } } } });
  if (!row) return null;
  const courseId = row.module.courseId;
  const data = await loadLearning(userId, courseId);
  const at = data?.flat.findIndex((l) => l.id === String(lessonId));
  if (!data || at < 0) return null;
  const entry = data.flat[at];
  const section = data.sections.find((s) => s.id === entry.sectionId);
  const open = (l) => (l && !l.locked ? l.id : null);
  const base = {
    id: entry.id,
    courseId,
    courseTitle: data.course.title,
    title: entry.title,
    type: entry.type,
    done: entry.done,
    locked: entry.locked,
    previousLessonId: open(data.flat[at - 1]),
    nextLessonId: open(data.flat[at + 1]),
    progress: { done: data.doneCount, total: data.total },
  };
  if (entry.locked) return { ...base, lockText: lockText(section.access), description: null, content: null, resources: [] };

  const lesson = await db.lesson.findUnique({ where: { id: entry.id } });
  const files = await db.lessonAttachment.findMany({ where: { lessonId: entry.id }, orderBy: { position: "asc" } });
  return {
    ...base,
    lockText: null,
    description: lesson.description ? sanitizeRichText(lesson.description) : null,
    content: await content(lesson),
    resources: await Promise.all(files.map(async (f) => ({ id: f.id, name: f.name, size: f.fileSize, mime: f.fileMime, url: await signed(f.filePath, f.name) }))),
  };
}
