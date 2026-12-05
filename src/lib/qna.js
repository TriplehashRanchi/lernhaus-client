import { staffRole, teamMemberName } from "@/lib/team";
import { db } from "@/lib/db";
import { loadLearning } from "@/lib/learn";
import { QNA_PAGE, QNA_TEXT_MAX, QUESTION_TITLE_MAX } from "@/lib/qna-text";
import { plainTextLength, richToText, sanitizeRichText } from "@/lib/rich-text";

// Course Q&A. Who may do what:
//   * Students of the course read the questions of a lesson that is open to them, and ask.
//   * Only the creator of the course and the person who asked can reply.
//   * People remove what they wrote; the creator removes anything in their course.
// A question is "answered" once the creator has replied.

const GONE = "This question no longer exists.";
const NO_ACCESS = "You cannot open the questions of this lesson.";

// What `userId` is to a lesson: { role: "creator" | "student", lesson }, or null for nobody.
export async function lessonAccess(userId, lessonId) {
  if (!userId || !lessonId) return null;
  const lesson = await db.lesson.findUnique({
    where: { id: String(lessonId) },
    select: { id: true, title: true, module: { select: { title: true, courseId: true, course: { select: { creatorId: true, creator: { select: { userId: true, displayName: true, avatarUrl: true } } } } } } },
  });
  if (!lesson) return null;
  if (lesson.module.course.creator.userId === userId) return { role: "creator", lesson };
  // A team member with Courses answers questions for the school, under their own name.
  if (await staffRole(userId, lesson.module.course.creatorId, "courses")) return { role: "creator", lesson, team: true };
  const learning = await loadLearning(userId, lesson.module.courseId);
  const entry = learning?.flat.find((l) => l.id === lesson.id);
  return entry && !entry.locked ? { role: "student", lesson } : null;
}

// ---------------------------------------------------------------- reading

// Names and pictures only: a student's email is never shown to others.
const AUTHOR = { select: { id: true, name: true, email: true, avatarUrl: true, creator: { select: { displayName: true, avatarUrl: true } } } };

// A reply from the school shows under the school's name, or, from a team member, under their own with a "Team" tag.
function author(user, fromCreator = false) {
  if (fromCreator && user.creator) return { name: user.creator.displayName, avatarUrl: user.creator.avatarUrl ?? null };
  if (fromCreator) return { name: teamMemberName(user), avatarUrl: user.avatarUrl ?? null, isTeam: true };
  return { name: user.name?.trim() || "Student", avatarUrl: null };
}

const ANSWERS = { where: { fromCreator: true }, select: { id: true }, take: 1 };
const card = (q, userId, role) => ({
  id: q.id,
  title: q.title,
  excerpt: richToText(q.body, 220),
  author: author(q.user),
  createdAt: q.createdAt.toISOString(),
  replies: q._count.replies,
  answered: q.replies.length > 0,
  canRemove: role === "creator" || q.userId === userId,
});

// The questions of one lesson, newest first.
export async function listQuestions({ userId, lessonId, page = 1 }) {
  const access = await lessonAccess(userId, lessonId);
  if (!access) return { error: NO_ACCESS };
  const where = { lessonId: access.lesson.id };
  const total = await db.lessonQuestion.count({ where });
  const pages = Math.max(1, Math.ceil(total / QNA_PAGE));
  const at = Math.min(Math.max(1, Math.floor(Number(page) || 1)), pages);
  const rows = await db.lessonQuestion.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (at - 1) * QNA_PAGE,
    take: QNA_PAGE,
    include: { user: AUTHOR, replies: ANSWERS, _count: { select: { replies: true } } },
  });
  return { ok: true, role: access.role, questions: rows.map((q) => card(q, userId, access.role)), total, page: at, pages };
}

async function findQuestion(userId, questionId) {
  const question = await db.lessonQuestion.findUnique({ where: { id: String(questionId ?? "") }, include: { user: AUTHOR } });
  if (!question) return null;
  const access = await lessonAccess(userId, question.lessonId);
  return access ? { question, access } : null;
}

// One question with all its replies, oldest first.
export async function getQuestion({ userId, questionId }) {
  const found = await findQuestion(userId, questionId);
  if (!found) return { error: GONE };
  const { question, access } = found;
  const mine = (row) => access.role === "creator" || row.userId === userId;
  const replies = await db.lessonReply.findMany({ where: { questionId: question.id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { user: AUTHOR } });
  const creator = access.lesson.module.course.creator;
  const me = access.team ? await db.user.findUnique({ where: { id: userId }, select: { name: true, email: true, avatarUrl: true } }) : null;
  return {
    ok: true,
    // How the creator appears beside their reply box.
    me: access.role !== "creator" ? null : access.team ? { name: teamMemberName(me), avatarUrl: me?.avatarUrl ?? null, isTeam: true } : { name: creator.displayName, avatarUrl: creator.avatarUrl ?? null },
    canReply: access.role === "creator" || question.userId === userId,
    section: access.lesson.module.title,
    chapter: access.lesson.title,
    question: {
      id: question.id,
      title: question.title,
      body: sanitizeRichText(question.body),
      imageUrl: question.imageUrl,
      author: author(question.user),
      createdAt: question.createdAt.toISOString(),
      canRemove: mine(question),
    },
    replies: replies.map((r) => ({
      id: r.id,
      body: sanitizeRichText(r.body),
      imageUrl: r.imageUrl,
      author: author(r.user, r.fromCreator),
      fromCreator: r.fromCreator,
      createdAt: r.createdAt.toISOString(),
      canRemove: mine(r),
    })),
  };
}

// ---------------------------------------------------------------- writing

// { body } cleaned for storing, or { error }. An editor with nothing in it counts as empty.
export function cleanBody(html) {
  const body = sanitizeRichText(html);
  const length = plainTextLength(body);
  if (length > QNA_TEXT_MAX) return { error: `Please keep it under ${QNA_TEXT_MAX.toLocaleString("en-IN")} characters.` };
  return { body: length ? body : "" };
}

// Plain typing (the creator's quick reply box) as safe paragraphs.
export function textToHtml(text) {
  const safe = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return safe ? safe.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br />")}</p>`).join("") : "";
}

// Checks everything about a new question before any picture is uploaded.
export async function checkQuestion({ userId, lessonId, title, body }) {
  const access = await lessonAccess(userId, lessonId);
  if (!access) return { error: NO_ACCESS };
  if (access.role !== "student") return { error: "Only students of the course can ask a question." };
  const name = String(title ?? "").replace(/\s+/g, " ").trim();
  if (!name) return { error: "Please add a title.", field: "title" };
  if (name.length > QUESTION_TITLE_MAX) return { error: `The title can be up to ${QUESTION_TITLE_MAX} characters.`, field: "title" };
  const text = cleanBody(body);
  if (text.error) return { error: text.error, field: "body" };
  return { ok: true, data: { lessonId: access.lesson.id, userId, title: name, body: text.body } };
}

export async function askQuestion({ userId, lessonId, title, body, imageUrl = null }) {
  const checked = await checkQuestion({ userId, lessonId, title, body });
  if (!checked.ok) return checked;
  const made = await db.lessonQuestion.create({ data: { ...checked.data, imageUrl }, select: { id: true } });
  return { ok: true, id: made.id };
}

export async function checkReply({ userId, questionId, body, hasImage }) {
  const found = await findQuestion(userId, questionId);
  if (!found) return { error: GONE };
  const fromCreator = found.access.role === "creator";
  if (!fromCreator && found.question.userId !== userId) return { error: "Only the creator and the person who asked can reply." };
  const text = cleanBody(body);
  if (text.error) return { error: text.error };
  if (!text.body && !hasImage) return { error: "Write a reply or add a picture." };
  return { ok: true, data: { questionId: found.question.id, userId, body: text.body, fromCreator } };
}

export async function addReply({ userId, questionId, body, imageUrl = null }) {
  const checked = await checkReply({ userId, questionId, body, hasImage: Boolean(imageUrl) });
  if (!checked.ok) return checked;
  const made = await db.lessonReply.create({ data: { ...checked.data, imageUrl }, select: { id: true } });
  return { ok: true, id: made.id };
}

// Both removals give back the pictures that are no longer used.
export async function removeQuestion({ userId, questionId }) {
  const found = await findQuestion(userId, questionId);
  if (!found) return { error: GONE };
  if (found.access.role !== "creator" && found.question.userId !== userId) return { error: "You can only remove your own question." };
  const replies = await db.lessonReply.findMany({ where: { questionId: found.question.id }, select: { imageUrl: true } });
  await db.lessonQuestion.delete({ where: { id: found.question.id } });
  return { ok: true, images: [found.question.imageUrl, ...replies.map((r) => r.imageUrl)].filter(Boolean) };
}

export async function removeReply({ userId, replyId }) {
  const reply = await db.lessonReply.findUnique({ where: { id: String(replyId ?? "") }, include: { question: { select: { lessonId: true } } } });
  if (!reply) return { error: "This reply no longer exists." };
  const access = await lessonAccess(userId, reply.question.lessonId);
  if (!access || (access.role !== "creator" && reply.userId !== userId)) return { error: "You can only remove your own reply." };
  await db.lessonReply.delete({ where: { id: reply.id } });
  return { ok: true, images: [reply.imageUrl].filter(Boolean) };
}

// ---------------------------------------------------------------- the creator's list

const inCourse = (courseId, creatorId) => ({ lesson: { module: { courseId, course: { creatorId } } } });
const UNANSWERED = { replies: { none: { fromCreator: true } } };

export const countUnanswered = (creatorId, courseId) => db.lessonQuestion.count({ where: { ...inCourse(courseId, creatorId), ...UNANSWERED } });

// Every question of a course for its creator, newest first. `filter` is "unanswered" or "all".
export async function courseQuestions({ creatorId, courseId, filter = "all", page = 1 }) {
  const course = await db.course.findFirst({ where: { id: String(courseId ?? ""), creatorId }, select: { id: true } });
  if (!course) return { error: "This course no longer exists." };
  const where = { ...inCourse(course.id, creatorId), ...(filter === "unanswered" ? UNANSWERED : {}) };
  const [total, unanswered] = await Promise.all([db.lessonQuestion.count({ where }), countUnanswered(creatorId, course.id)]);
  const pages = Math.max(1, Math.ceil(total / QNA_PAGE));
  const at = Math.min(Math.max(1, Math.floor(Number(page) || 1)), pages);
  const rows = await db.lessonQuestion.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (at - 1) * QNA_PAGE,
    take: QNA_PAGE,
    include: { user: AUTHOR, replies: ANSWERS, lesson: { select: { title: true } } },
  });
  return {
    ok: true,
    rows: rows.map((q) => ({ id: q.id, title: q.title, author: author(q.user), chapter: q.lesson.title, createdAt: q.createdAt.toISOString(), answered: q.replies.length > 0 })),
    total,
    unanswered,
    page: at,
    pages,
  };
}

// The pictures of all questions and replies under some lessons, to delete with them.
export async function questionImages(lessonWhere) {
  const [questions, replies] = await Promise.all([
    db.lessonQuestion.findMany({ where: { lesson: lessonWhere, imageUrl: { not: null } }, select: { imageUrl: true } }),
    db.lessonReply.findMany({ where: { question: { lesson: lessonWhere }, imageUrl: { not: null } }, select: { imageUrl: true } }),
  ]);
  return [...questions, ...replies].map((r) => r.imageUrl);
}
