"use server";

import { requireUser } from "@/lib/auth";
import { countChannelMembers, listChannelMembers } from "@/lib/channels";
import { addComment, commentTextSchema, deleteComment, loadChannelFeed, loadComments, loadStudentFeed, recordView, toggleLike } from "@/lib/community";
import { onComment, onCommentRemoved, onPostLiked } from "@/lib/gamification";
import { rateLimit, waitText } from "@/lib/rate-limit";

// Actions used by both sides of the feed. Each one works out who is asking from the session, and the
// rules in lib/community.js decide what they may do (students read, like and comment; the creator
// comments and deletes), so nothing here trusts the browser about roles.

export async function likePost(postId) {
  const user = await requireUser("/learn/community");
  const gate = await rateLimit({ key: `like:${user.id}`, max: 300, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: "Slow down a little." };
  const res = await toggleLike({ postId: String(postId ?? ""), userId: user.id });
  if (res.ok && res.liked) await onPostLiked({ userId: user.id, postId: String(postId) });
  return res;
}

export async function postComment(postId, text, parentId) {
  const user = await requireUser("/learn/community");
  const body = commentTextSchema.safeParse(text ?? "");
  if (!body.success) return { error: body.error.issues[0].message };
  const gate = await rateLimit({ key: `comment:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many comments. Try again in ${waitText(gate.retryAfter)}.` };
  const res = await addComment({ postId: String(postId ?? ""), userId: user.id, body: body.data, parentId: parentId ? String(parentId) : null });
  if (res.ok) await onComment({ userId: user.id, postId: String(postId), commentId: res.id });
  return res;
}

export async function removeComment(commentId) {
  const user = await requireUser("/learn/community");
  const res = await deleteComment({ commentId: String(commentId ?? ""), userId: user.id });
  // Replies go with their comment, and so do the points they earned.
  if (res.ok) for (const id of res.removedIds) await onCommentRemoved({ commentId: id });
  return res;
}

export async function listComments(postId, skip = 0) {
  const user = await requireUser("/learn/community");
  const res = await loadComments({ postId: String(postId ?? ""), userId: user.id, skip: Math.max(0, Math.floor(Number(skip) || 0)) });
  return res ? { ok: true, ...res } : { error: "You cannot open these comments." };
}

// Counts a student's first look at a post (the eye on the card).
export async function recordPostView(postId) {
  const user = await requireUser("/learn/community");
  return recordView({ postId: String(postId ?? ""), userId: user.id });
}

// "Load more" on a student's feed, or on one channel when `channelId` is given.
export async function loadMoreStudentPosts({ skip, channelId } = {}) {
  const user = await requireUser("/learn/community");
  const start = Math.max(0, Math.floor(Number(skip) || 0));
  if (channelId) {
    const page = await loadChannelFeed({ channelId: String(channelId), userId: user.id, skip: start });
    return page ? { ok: true, ...page } : { error: "You cannot open this channel." };
  }
  return { ok: true, ...(await loadStudentFeed({ userId: user.id, skip: start })) };
}

// The people in a channel. Only the channel's creator gets the list; anyone who can open the channel gets the count.
export async function loadChannelMembersPage(channelId, { query, skip } = {}) {
  const user = await requireUser("/learn/community");
  const page = await listChannelMembers({ channelId: String(channelId ?? ""), userId: user.id, query: String(query ?? "").slice(0, 80), skip: Math.max(0, Math.floor(Number(skip) || 0)) });
  return page ? { ok: true, ...page } : { error: "You cannot see the members of this channel." };
}

export async function loadChannelMemberCount(channelId) {
  const user = await requireUser("/learn/community");
  const count = await countChannelMembers({ channelId: String(channelId ?? ""), userId: user.id });
  return count === null ? { error: "You cannot open this channel." } : { ok: true, count };
}
