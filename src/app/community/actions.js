"use server";

import { requireUser } from "@/lib/auth";
import { addComment, commentTextSchema, deleteComment, isStudentOf, loadComments, loadFeed, recordView, toggleLike } from "@/lib/community";
import { rateLimit, waitText } from "@/lib/rate-limit";

// Actions used by both sides of the feed. Each one works out who is asking from the session, and the
// rules in lib/community.js decide what they may do (students read, like and comment; the creator
// comments and deletes), so nothing here trusts the browser about roles.

export async function likePost(postId) {
  const user = await requireUser("/learn/community");
  const gate = await rateLimit({ key: `like:${user.id}`, max: 300, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: "Slow down a little." };
  return toggleLike({ postId: String(postId ?? ""), userId: user.id });
}

export async function postComment(postId, text) {
  const user = await requireUser("/learn/community");
  const body = commentTextSchema.safeParse(text ?? "");
  if (!body.success) return { error: body.error.issues[0].message };
  const gate = await rateLimit({ key: `comment:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many comments. Try again in ${waitText(gate.retryAfter)}.` };
  return addComment({ postId: String(postId ?? ""), userId: user.id, body: body.data });
}

export async function removeComment(commentId) {
  const user = await requireUser("/learn/community");
  return deleteComment({ commentId: String(commentId ?? ""), userId: user.id });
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

// "Load more" on a student's feed.
export async function loadMoreStudentPosts({ creatorId, skip } = {}) {
  const user = await requireUser("/learn/community");
  const id = String(creatorId ?? "");
  if (!(await isStudentOf(user.id, id))) return { error: "You cannot open this feed." };
  const start = Math.max(0, Math.floor(Number(skip) || 0));
  return { ok: true, ...(await loadFeed({ creatorId: id, viewerId: user.id, mode: "student", skip: start })) };
}
