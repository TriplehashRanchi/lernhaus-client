import { db } from "@/lib/db";
import { studentDisplayName } from "@/lib/certificates";
import { deleteMessage, openRoom } from "@/lib/chat";
import { deletePost, loadPost } from "@/lib/community";

// Reports and blocking, which the app stores ask for wherever people can write to each other.
//   report: a student flags a post, a comment or a chat message of a school; the school's creator (or a team member
//           with Community) sees it on the Reports page and removes the content or dismisses the report
//   block:  a student hides another student's comments and chat messages from themselves (see lib/blocks.js)
// Everything takes explicit user ids and checks access itself, like lib/community.js and lib/chat.js.

import { DETAILS_MAX, REPORT_KINDS, REPORT_REASONS } from "@/lib/moderation-text";

export { DETAILS_MAX, REPORT_KINDS, REPORT_REASONS };

const reasonLabel = (id) => REPORT_REASONS.find((r) => r.id === id)?.label ?? "Something else";

// ---------------------------------------------------------------- reporting

// What is being reported, after checking the reporter can see it: { creatorId, targetUserId } or { error }.
async function reportTarget({ kind, targetId, userId }) {
  if (kind === "POST") {
    const found = await loadPost({ postId: targetId, userId });
    if (!found) return { error: "This post no longer exists." };
    if (found.role === "creator") return { error: "You run this community: delete the post instead." };
    const post = await db.post.findUnique({ where: { id: targetId }, select: { creatorId: true, creator: { select: { userId: true } } } });
    return { creatorId: post.creatorId, targetUserId: post.creator.userId };
  }
  if (kind === "COMMENT") {
    const c = await db.postComment.findUnique({ where: { id: targetId }, select: { userId: true, postId: true, post: { select: { creatorId: true } } } });
    if (!c) return { error: "This comment no longer exists." };
    if (c.userId === userId) return { error: "You cannot report your own comment." };
    const found = await loadPost({ postId: c.postId, userId });
    if (!found) return { error: "This comment no longer exists." };
    if (found.role === "creator") return { error: "You run this community: delete the comment instead." };
    return { creatorId: c.post.creatorId, targetUserId: c.userId };
  }
  if (kind === "MESSAGE") {
    const m = await db.chatMessage.findUnique({ where: { id: targetId }, select: { userId: true, channelId: true, conversationId: true, deletedAt: true } });
    if (!m || m.deletedAt) return { error: "This message no longer exists." };
    if (m.userId === userId) return { error: "You cannot report your own message." };
    const room = await openRoom({ scope: m.channelId ? "channel" : "dm", id: m.channelId ?? m.conversationId, userId });
    if (!room) return { error: "This message no longer exists." };
    if (room.role === "creator") return { error: "You run this chat: delete the message instead." };
    return { creatorId: room.creatorId, targetUserId: m.userId };
  }
  return { error: "This cannot be reported." };
}

// A student reports a post, comment or chat message. Reporting the same thing again changes nothing.
// Returns { ok } or { error }.
export async function reportContent({ userId, kind, targetId, reason, details = "" }) {
  const k = String(kind ?? "").toUpperCase();
  if (!REPORT_KINDS.includes(k)) return { error: "This cannot be reported." };
  if (!REPORT_REASONS.some((r) => r.id === reason)) return { error: "Choose a reason." };
  const note = String(details ?? "").trim();
  if (note.length > DETAILS_MAX) return { error: `Keep the note under ${DETAILS_MAX} characters.` };
  const target = await reportTarget({ kind: k, targetId: String(targetId ?? ""), userId });
  if (target.error) return target;
  await db.report.upsert({
    where: { reporterId_kind_targetId: { reporterId: userId, kind: k, targetId: String(targetId) } },
    create: { creatorId: target.creatorId, reporterId: userId, kind: k, targetId: String(targetId), targetUserId: target.targetUserId, reason, details: note },
    update: {},
  });
  return { ok: true };
}

// ---------------------------------------------------------------- blocking

// Whether a person runs any school (as its owner or on its team). They cannot be blocked: they run the community, and
// students can report what they write instead.
async function runsASchool(userId) {
  const [owner, member] = await Promise.all([db.creator.findUnique({ where: { userId }, select: { id: true } }), db.teamMember.findUnique({ where: { userId }, select: { id: true } })]);
  return Boolean(owner || member);
}

export async function blockUser({ userId, targetId }) {
  const target = String(targetId ?? "");
  if (!target || target === userId) return { error: "You cannot block yourself." };
  const exists = await db.user.findUnique({ where: { id: target }, select: { id: true } }).catch(() => null);
  if (!exists) return { error: "This person no longer exists." };
  if (await runsASchool(target)) return { error: "You cannot block the school's creator or team. You can report a message instead." };
  await db.userBlock.createMany({ data: [{ blockerId: userId, blockedId: target }], skipDuplicates: true });
  return { ok: true };
}

export async function unblockUser({ userId, targetId }) {
  await db.userBlock.deleteMany({ where: { blockerId: userId, blockedId: String(targetId ?? "") } });
  return { ok: true };
}

// The people this user blocked, newest first: [{ id, name, avatarUrl, at }].
export async function listBlocked({ userId }) {
  const rows = await db.userBlock.findMany({
    where: { blockerId: userId },
    orderBy: { createdAt: "desc" },
    include: { blocked: { select: { id: true, name: true, email: true, avatarUrl: true } } },
  });
  return rows.map((r) => ({ id: r.blocked.id, name: studentDisplayName(r.blocked), avatarUrl: r.blocked.avatarUrl, at: r.createdAt }));
}

// ---------------------------------------------------------------- the creator's review

// The reported things of a school, one entry per post, comment or message, most recently reported first. Each has the
// content as it is now (null when it is already gone), who wrote it, and every report on it.
//   status: "OPEN" (waiting) or "DONE" (removed or dismissed)
export async function listReports({ creatorId, status = "OPEN", take = 100 }) {
  const rows = await db.report.findMany({
    where: { creatorId, ...(status === "OPEN" ? { status: "OPEN" } : { status: { not: "OPEN" } }) },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { reporter: { select: { name: true, email: true } } },
  });
  const groups = new Map();
  for (const r of rows) {
    const key = `${r.kind}:${r.targetId}`;
    if (!groups.has(key)) groups.set(key, { key, kind: r.kind, targetId: r.targetId, targetUserId: r.targetUserId, status: r.status, lastAt: r.createdAt, resolvedAt: r.resolvedAt, reports: [] });
    groups.get(key).reports.push({ id: r.id, reason: reasonLabel(r.reason), details: r.details, at: r.createdAt, by: studentDisplayName(r.reporter) });
  }
  const list = [...groups.values()].slice(0, take);

  const ids = (kind) => list.filter((g) => g.kind === kind).map((g) => g.targetId);
  const people = { select: { name: true, email: true } };
  const [posts, comments, messages] = await Promise.all([
    db.post.findMany({ where: { id: { in: ids("POST") }, creatorId }, select: { id: true, body: true, createdAt: true, creator: { select: { displayName: true } }, images: { select: { id: true } } } }),
    db.postComment.findMany({ where: { id: { in: ids("COMMENT") }, post: { creatorId } }, select: { id: true, body: true, createdAt: true, postId: true, user: people } }),
    db.chatMessage.findMany({
      where: { id: { in: ids("MESSAGE") }, deletedAt: null },
      select: { id: true, body: true, createdAt: true, attachmentName: true, channelId: true, conversationId: true, channel: { select: { name: true, creatorId: true } }, conversation: { select: { creatorId: true } }, user: people },
    }),
  ]);
  const byId = new Map([...posts.map((p) => [`POST:${p.id}`, { text: p.body, extra: p.images.length ? `${p.images.length} picture${p.images.length > 1 ? "s" : ""}` : "", author: p.creator.displayName, at: p.createdAt, where: "Post" }]), ...comments.map((c) => [`COMMENT:${c.id}`, { text: c.body, author: studentDisplayName(c.user), at: c.createdAt, where: "Comment on a post", postId: c.postId }])]);
  for (const m of messages) {
    if ((m.channel?.creatorId ?? m.conversation?.creatorId) !== creatorId) continue;
    byId.set(`MESSAGE:${m.id}`, { text: m.body, extra: m.attachmentName ? `File: ${m.attachmentName}` : "", author: studentDisplayName(m.user), at: m.createdAt, where: m.channel ? `Message in #${m.channel.name}` : "Direct message" });
  }
  return list.map((g) => ({ ...g, content: byId.get(g.key) ?? null }));
}

// The creator removes reported content (or it is already gone) or dismisses the reports on it. Every open report on the
// same thing is closed. Returns { ok, removedUrls, removedPath, notify } or { error }; the caller deletes the files and
// signals the chat.
export async function resolveReports({ creatorId, userId, kind, targetId, action }) {
  const k = String(kind ?? "").toUpperCase();
  const id = String(targetId ?? "");
  const open = await db.report.count({ where: { creatorId, kind: k, targetId: id } });
  if (!open) return { error: "This report no longer exists." };
  let removed = {};
  if (action === "remove") {
    if (k === "POST") {
      const res = await deletePost({ postId: id, creatorId });
      if (res.ok) removed.removedUrls = res.removedUrls;
    } else if (k === "COMMENT") {
      const c = await db.postComment.findFirst({ where: { id, post: { creatorId } }, select: { id: true } });
      if (c) {
        await db.postComment.delete({ where: { id } });
        removed.commentId = id;
      }
    } else if (k === "MESSAGE") {
      const res = await deleteMessage({ messageId: id, userId });
      if (res.ok) removed = { removedPath: res.removedPath, notify: res.notify };
      else if (res.error !== "This message no longer exists.") return res;
    }
  } else if (action !== "dismiss") return { error: "Choose remove or dismiss." };
  await db.report.updateMany({ where: { creatorId, kind: k, targetId: id, status: "OPEN" }, data: { status: action === "remove" ? "REMOVED" : "DISMISSED", resolvedAt: new Date() } });
  return { ok: true, ...removed };
}

// How many posts, comments and messages wait for the creator (several reports on one thing count once).
export async function countOpenReports(creatorId) {
  const rows = await db.report.groupBy({ by: ["kind", "targetId"], where: { creatorId, status: "OPEN" } });
  return rows.length;
}

