import { db } from "@/lib/db";
import { lessonAccess } from "@/lib/qna";
import { teamMemberName } from "@/lib/team";

// Comments under a lesson. Who may do what:
//   * Anyone who can open the lesson (its students, the creator, a team member with Courses) reads,
//     comments and replies.
//   * People remove what they wrote; the creator removes anything in their course.
// Replies go one level deep. A thread is "unread" for the creator until they open it or mark it read,
// and becomes unread again when a student replies.

export const COMMENT_MAX = 2000;
export const COMMENT_PAGE = 20;
const NO_ACCESS = "You cannot open the comments of this lesson.";
const GONE = "This comment no longer exists.";

// Names and pictures only: a student's email is never shown to other students.
const AUTHOR = { select: { name: true, email: true, avatarUrl: true, creator: { select: { displayName: true, avatarUrl: true } } } };

function author(user, fromCreator) {
  if (fromCreator && user.creator) return { name: user.creator.displayName, avatarUrl: user.creator.avatarUrl ?? null };
  if (fromCreator) return { name: teamMemberName(user), avatarUrl: user.avatarUrl ?? null, isTeam: true };
  return { name: user.name?.trim() || "Student", avatarUrl: null };
}

const view = (row, userId, role) => ({
  id: row.id,
  body: row.body,
  author: author(row.user, row.fromCreator),
  fromCreator: row.fromCreator,
  createdAt: row.createdAt.toISOString(),
  canRemove: role === "creator" || row.userId === userId,
});

const REPLIES = { orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { user: AUTHOR } };

// The viewer as they appear beside the comment box.
async function viewer(userId, access) {
  const user = await db.user.findUnique({ where: { id: userId }, ...AUTHOR });
  return user ? author(user, access.role === "creator") : { name: "You", avatarUrl: null };
}

// A lesson's comments, newest first, each with its replies oldest first. `take` grows with "Show more".
export async function listComments({ userId, lessonId, take = COMMENT_PAGE }) {
  const access = await lessonAccess(userId, lessonId);
  if (!access) return { error: NO_ACCESS };
  const where = { lessonId: access.lesson.id, parentId: null };
  const [total, rows, me] = await Promise.all([
    db.lessonComment.count({ where }),
    db.lessonComment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: Math.min(Math.max(COMMENT_PAGE, Math.floor(Number(take) || 0)), 500),
      include: { user: AUTHOR, replies: REPLIES },
    }),
    viewer(userId, access),
  ]);
  return {
    ok: true,
    me,
    total,
    comments: rows.map((c) => ({ ...view(c, userId, access.role), replies: c.replies.map((r) => view(r, userId, access.role)) })),
  };
}

export async function addComment({ userId, lessonId, parentId = null, body }) {
  const text = String(body ?? "").replace(/\r\n?/g, "\n").trim();
  if (!text) return { error: "Write something first." };
  if (text.length > COMMENT_MAX) return { error: `Please keep it under ${COMMENT_MAX.toLocaleString("en-IN")} characters.` };

  let parent = null;
  if (parentId) {
    parent = await db.lessonComment.findUnique({ where: { id: String(parentId) }, select: { id: true, lessonId: true, parentId: true } });
    if (!parent) return { error: GONE };
  }
  const access = await lessonAccess(userId, parent ? parent.lessonId : lessonId);
  if (!access) return { error: NO_ACCESS };

  const fromCreator = access.role === "creator";
  const top = parent ? (parent.parentId ?? parent.id) : null; // a reply to a reply joins the same thread
  const made = await db.lessonComment.create({
    data: { lessonId: access.lesson.id, userId, parentId: top, body: text, fromCreator, unread: !top && !fromCreator },
    select: { id: true },
  });
  // The creator replying has read the thread; a student replying brings it back.
  if (top) await db.lessonComment.update({ where: { id: top }, data: { unread: !fromCreator } });
  return { ok: true, id: made.id };
}

export async function removeComment({ userId, commentId }) {
  const row = await db.lessonComment.findUnique({ where: { id: String(commentId ?? "") }, select: { id: true, lessonId: true, userId: true } });
  if (!row) return { error: GONE };
  const access = await lessonAccess(userId, row.lessonId);
  if (!access || (access.role !== "creator" && row.userId !== userId)) return { error: "You can only remove your own comment." };
  await db.lessonComment.delete({ where: { id: row.id } });
  return { ok: true };
}

// ---------------------------------------------------------------- the creator's list

const threads = (creatorId, courseId) => ({ parentId: null, lesson: { module: { courseId, course: { creatorId } } } });

export const countUnreadComments = (creatorId, courseId) => db.lessonComment.count({ where: { ...threads(creatorId, courseId), unread: true } });

// A day typed as YYYY-MM-DD, read as that day in India. null when empty or not a date.
function day(value, end = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return null;
  const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00"}+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function courseComments({ creatorId, courseId, filter = "all", search = "", from = "", to = "", page = 1 }) {
  const course = await db.course.findFirst({ where: { id: String(courseId ?? ""), creatorId }, select: { id: true } });
  if (!course) return { error: "This course no longer exists." };
  const q = String(search ?? "").trim().slice(0, 100);
  const since = day(from);
  const until = day(to, true);
  const where = {
    ...threads(creatorId, course.id),
    ...(filter === "unread" ? { unread: true } : filter === "read" ? { unread: false } : {}),
    ...(q ? { user: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } } : {}),
    ...(since || until ? { createdAt: { ...(since ? { gte: since } : {}), ...(until ? { lte: until } : {}) } } : {}),
  };
  const [total, unread] = await Promise.all([db.lessonComment.count({ where }), countUnreadComments(creatorId, course.id)]);
  const pages = Math.max(1, Math.ceil(total / COMMENT_PAGE));
  const at = Math.min(Math.max(1, Math.floor(Number(page) || 1)), pages);
  const rows = await db.lessonComment.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (at - 1) * COMMENT_PAGE,
    take: COMMENT_PAGE,
    include: { user: AUTHOR, lesson: { select: { title: true } }, _count: { select: { replies: true } } },
  });
  return {
    ok: true,
    rows: rows.map((c) => ({
      id: c.id,
      body: c.body,
      author: author(c.user, c.fromCreator),
      chapter: c.lesson.title,
      createdAt: c.createdAt.toISOString(),
      replies: c._count.replies,
      unread: c.unread,
    })),
    total,
    unread,
    page: at,
    pages,
  };
}

// One thread for the creator's side panel. Opening it marks it read.
export async function openThread({ userId, commentId }) {
  const row = await db.lessonComment.findFirst({ where: { id: String(commentId ?? ""), parentId: null }, include: { user: AUTHOR, replies: REPLIES } });
  if (!row) return { error: GONE };
  const access = await lessonAccess(userId, row.lessonId);
  if (access?.role !== "creator") return { error: GONE };
  if (row.unread) await db.lessonComment.update({ where: { id: row.id }, data: { unread: false } });
  return {
    ok: true,
    me: await viewer(userId, access),
    lessonId: row.lessonId,
    section: access.lesson.module.title,
    chapter: access.lesson.title,
    comment: view(row, userId, "creator"),
    replies: row.replies.map((r) => view(r, userId, "creator")),
  };
}

export async function markComments({ creatorId, courseId, ids, unread }) {
  const list = Array.isArray(ids) ? ids.slice(0, 100).map(String) : [];
  const res = await db.lessonComment.updateMany({ where: { ...threads(creatorId, String(courseId ?? "")), id: { in: list } }, data: { unread: Boolean(unread) } });
  return { ok: true, count: res.count };
}
