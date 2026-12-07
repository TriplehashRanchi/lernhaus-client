import { db } from "@/lib/db";
import { issueCertificateIfComplete } from "@/lib/certificates";
import { onLessonCompleted } from "@/lib/gamification";
import { lessonAccess } from "@/lib/qna";
import {
  ANSWER_MAX,
  DESCRIPTION_MAX,
  TIME_MAX,
  TITLE_MAX,
  cleanQuestions,
  grade,
  passes,
  problems,
  totalMarks,
} from "@/lib/assignment-meta";

// A quiz-style assignment on a lesson. Rules:
//   * The creator edits it; students see it only once published.
//   * An attempt keeps its own copy of the questions, so later edits never change a result.
//   * The right answers never reach a student who can still try again.
//   * The lesson counts as complete when an attempt is handed in, or, with "must pass", when one passes.

const GONE = "This assignment no longer exists.";
const NO_ACCESS = "You cannot open this assignment.";
const GRACE_MS = 60 * 1000; // for a slow connection when the timer runs out

const ownLesson = (creatorId, lessonId) =>
  db.lesson.findFirst({
    where: { id: String(lessonId ?? ""), module: { course: { creatorId } } },
    include: { assignment: true, module: { select: { courseId: true } } },
  });

const settings = (a) => ({
  description: a?.description ?? "",
  passPercent: a?.passPercent ?? 75,
  enforcePass: a?.enforcePass ?? false,
  timeLimitMin: a?.timeLimitMin ?? null,
  allowRetake: a?.allowRetake ?? false,
});

// ---------------------------------------------------------------- the creator

// Turns a chapter into an assignment (or does nothing if it already is one).
export async function startAssignment({ creatorId, lessonId }) {
  const lesson = await ownLesson(creatorId, lessonId);
  if (!lesson) return { error: "This lesson no longer exists." };
  await db.$transaction([
    db.lesson.update({ where: { id: lesson.id }, data: { type: "ASSIGNMENT" } }),
    db.assignment.upsert({ where: { lessonId: lesson.id }, create: { lessonId: lesson.id }, update: {} }),
  ]);
  return { ok: true, courseId: lesson.module.courseId };
}

export async function editorData({ creatorId, lessonId }) {
  const lesson = await ownLesson(creatorId, lessonId);
  if (!lesson || lesson.type !== "ASSIGNMENT") return null;
  return {
    lessonId: lesson.id,
    courseId: lesson.module.courseId,
    title: lesson.title,
    ...settings(lesson.assignment),
    published: lesson.assignment?.published ?? false,
    questions: cleanQuestions(lesson.assignment?.questions),
  };
}

// `publish`: true publishes, false makes it a draft, undefined leaves it as it is.
export async function saveAssignment({ creatorId, lessonId, input, publish }) {
  const lesson = await ownLesson(creatorId, lessonId);
  if (!lesson || lesson.type !== "ASSIGNMENT") return { error: GONE };

  const title = String(input?.title ?? "").trim();
  if (!title || title.length > TITLE_MAX) return { error: `Give the assignment a title of up to ${TITLE_MAX} characters.` };
  const passPercent = Math.floor(Number(input?.passPercent));
  if (!(passPercent >= 1 && passPercent <= 100)) return { error: "The passing percentage must be from 1 to 100." };
  let timeLimitMin = null;
  if (input?.timeLimitMin != null && input.timeLimitMin !== "") {
    timeLimitMin = Math.floor(Number(input.timeLimitMin));
    if (!(timeLimitMin >= 1 && timeLimitMin <= TIME_MAX)) return { error: `The time limit must be from 1 to ${TIME_MAX} minutes.` };
  }
  const questions = cleanQuestions(input?.questions);
  const published = publish ?? lesson.assignment?.published ?? false;
  if (published) {
    const wrong = problems(questions);
    if (wrong) return { error: wrong };
  }
  const data = {
    description: String(input?.description ?? "").trim().slice(0, DESCRIPTION_MAX),
    passPercent,
    enforcePass: Boolean(input?.enforcePass),
    timeLimitMin,
    allowRetake: Boolean(input?.allowRetake),
    published,
    questions,
  };
  await db.$transaction([
    db.lesson.update({ where: { id: lesson.id }, data: { title } }),
    db.assignment.upsert({ where: { lessonId: lesson.id }, create: { lessonId: lesson.id, ...data }, update: data }),
  ]);
  return { ok: true, published, questions };
}

// ---------------------------------------------------------------- the student

// The questions without anything that gives the answer away.
const hidden = (questions) => questions.map((q) => ({ ...q, options: q.options.map(({ id, text, image }) => ({ id, text, image })) }));

const deadline = (attempt) => (attempt.timeLimitMin ? attempt.startedAt.getTime() + attempt.timeLimitMin * 60 * 1000 : null);

const canTryAgain = (last, a) => !last || (last.status !== "REVIEW" && last.status !== "OPEN" && (a.allowRetake || (a.enforcePass && last.status === "FAILED")));

async function completeLesson(userId, lessonId, courseId) {
  // The creator trying their own assignment has no progress to keep.
  if (!(await db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } }, select: { id: true } }))) return;
  await db.lessonProgress.upsert({ where: { userId_lessonId: { userId, lessonId } }, create: { userId, lessonId }, update: {} });
  await onLessonCompleted({ userId, lessonId });
  await issueCertificateIfComplete(userId, courseId);
}

// Hands in an open attempt. `answers` are ignored when the time had already run out.
async function close(attempt, answers, courseId, now) {
  const end = deadline(attempt);
  const late = end !== null && now.getTime() > end + GRACE_MS;
  const given = {};
  for (const q of attempt.questions) {
    const value = late ? undefined : answers?.[q.id];
    if (q.type === "subjective") given[q.id] = String(value ?? "").trim().slice(0, ANSWER_MAX);
    else {
      const known = new Set(q.options.map((o) => o.id));
      const picked = [...new Set(Array.isArray(value) ? value : [])].filter((id) => known.has(id));
      given[q.id] = q.type === "single" ? picked.slice(0, 1) : picked;
    }
  }
  const result = grade(attempt.questions, given);
  const status = result.waiting ? "REVIEW" : passes(result.score, result.total, attempt.passPercent) ? "PASSED" : "FAILED";
  // Only an attempt that is still open can be handed in, so a double click counts once.
  const saved = await db.assignmentAttempt.updateMany({
    where: { id: attempt.id, status: "OPEN" },
    data: { answers: given, marks: result.marks, score: result.score, total: result.total, status, submittedAt: now },
  });
  if (!saved.count) return;
  const a = await db.assignment.findUnique({ where: { lessonId: attempt.lessonId } });
  if (!a?.enforcePass || status === "PASSED") await completeLesson(attempt.userId, attempt.lessonId, courseId);
}

const latest = (userId, lessonId) => db.assignmentAttempt.findFirst({ where: { userId, lessonId }, orderBy: [{ startedAt: "desc" }, { id: "desc" }] });

// What the student's page shows: the cover, an open attempt, or the last result.
export async function studentAssignment({ userId, lessonId, now = new Date() }) {
  const access = await lessonAccess(userId, lessonId);
  if (!access) return { error: NO_ACCESS };
  const a = await db.assignment.findUnique({ where: { lessonId: access.lesson.id } });
  if (!a?.published) return { ok: true, ready: false };

  let last = await latest(userId, access.lesson.id);
  if (last?.status === "OPEN" && deadline(last) !== null && now.getTime() > deadline(last) + GRACE_MS) {
    await close(last, {}, access.lesson.module.courseId, now);
    last = await latest(userId, access.lesson.id);
  }
  const questions = cleanQuestions(a.questions);
  const again = canTryAgain(last, a);
  const base = { ok: true, ready: true, ...settings(a), count: questions.length, total: totalMarks(questions), canStart: again };

  if (last?.status === "OPEN") {
    const end = deadline(last);
    return { ...base, canStart: false, open: { id: last.id, questions: hidden(last.questions), secondsLeft: end === null ? null : Math.max(0, Math.round((end - now.getTime()) / 1000)) } };
  }
  if (!last) return base;
  return {
    ...base,
    result: {
      status: last.status,
      score: last.score,
      total: last.total,
      feedback: last.feedback,
      answers: last.answers,
      marks: last.marks,
      // The right answers are shown only when there is no further try.
      questions: again ? hidden(last.questions) : last.questions,
    },
  };
}

export async function startAttempt({ userId, lessonId, now = new Date() }) {
  const view = await studentAssignment({ userId, lessonId, now });
  if (view.error) return view;
  if (!view.ready) return { error: "This assignment is not ready yet." };
  if (view.open) return { ok: true };
  if (!view.canStart) return { error: "You have already handed this in." };
  const a = await db.assignment.findUnique({ where: { lessonId: String(lessonId) } });
  await db.assignmentAttempt.create({
    data: { lessonId: a.lessonId, userId, questions: cleanQuestions(a.questions), passPercent: a.passPercent, timeLimitMin: a.timeLimitMin, startedAt: now },
  });
  return { ok: true };
}

export async function submitAttempt({ userId, attemptId, answers, now = new Date() }) {
  const attempt = await db.assignmentAttempt.findFirst({ where: { id: String(attemptId ?? ""), userId }, include: { lesson: { select: { module: { select: { courseId: true } } } } } });
  if (!attempt) return { error: GONE };
  if (!(await lessonAccess(userId, attempt.lessonId))) return { error: NO_ACCESS };
  if (attempt.status !== "OPEN") return { ok: true };
  await close(attempt, answers, attempt.lesson.module.courseId, now);
  return { ok: true };
}

// ---------------------------------------------------------------- the creator's list

const inCourse = (creatorId, courseId) => ({ status: { not: "OPEN" }, lesson: { module: { courseId, course: { creatorId } } } });

export const countToReview = (creatorId, courseId) => db.assignmentAttempt.count({ where: { ...inCourse(creatorId, courseId), status: "REVIEW" } });

const person = (user) => ({ name: user.name?.trim() || "Student", email: user.email });

export async function courseSubmissions({ creatorId, courseId, page = 1 }) {
  const where = inCourse(creatorId, String(courseId ?? ""));
  const total = await db.assignmentAttempt.count({ where });
  const pages = Math.max(1, Math.ceil(total / 20));
  const at = Math.min(Math.max(1, Math.floor(Number(page) || 1)), pages);
  const rows = await db.assignmentAttempt.findMany({
    where,
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    skip: (at - 1) * 20,
    take: 20,
    include: { user: { select: { name: true, email: true } }, lesson: { select: { title: true } } },
  });
  return {
    ok: true,
    rows: rows.map((r) => ({ id: r.id, student: person(r.user), assignment: r.lesson.title, score: r.score, total: r.total, status: r.status, submittedAt: r.submittedAt.toISOString() })),
    total,
    toReview: await countToReview(creatorId, String(courseId ?? "")),
    page: at,
    pages,
  };
}

const ownAttempt = (creatorId, id) =>
  db.assignmentAttempt.findFirst({
    where: { id: String(id ?? ""), status: { not: "OPEN" }, lesson: { module: { course: { creatorId } } } },
    include: { user: { select: { name: true, email: true } }, lesson: { select: { title: true, module: { select: { courseId: true } } } } },
  });

export async function openSubmission({ creatorId, attemptId }) {
  const r = await ownAttempt(creatorId, attemptId);
  if (!r) return { error: "This submission no longer exists." };
  return { ok: true, id: r.id, student: person(r.user), assignment: r.lesson.title, status: r.status, score: r.score, total: r.total, passPercent: r.passPercent, questions: r.questions, answers: r.answers, marks: r.marks, feedback: r.feedback ?? "" };
}

// Marks the written answers and leaves a note. `marks`: { questionId: number } for written questions.
export async function reviewSubmission({ creatorId, attemptId, marks, feedback }) {
  const r = await ownAttempt(creatorId, attemptId);
  if (!r) return { error: "This submission no longer exists." };
  const next = { ...r.marks };
  for (const q of r.questions) {
    if (q.type !== "subjective") continue;
    const raw = marks?.[q.id] ?? next[q.id];
    const value = Number(raw);
    if (raw === null || raw === "" || raw === undefined || !Number.isInteger(value) || value < 0 || value > q.marks) {
      return { error: `Give every written answer marks from 0 to its maximum.` };
    }
    next[q.id] = value;
  }
  const score = r.questions.reduce((n, q) => n + (next[q.id] ?? 0), 0);
  const status = passes(score, r.total, r.passPercent) ? "PASSED" : "FAILED";
  await db.assignmentAttempt.update({ where: { id: r.id }, data: { marks: next, score, status, feedback: String(feedback ?? "").trim().slice(0, 2000) || null } });
  if (status === "PASSED") await completeLesson(r.userId, r.lessonId, r.lesson.module.courseId);
  return { ok: true, status };
}
