"use server";

import { revalidatePath } from "next/cache";
import { requireModule, requireUser } from "@/lib/auth";
import { blockUser, listBlocked, reportContent, resolveReports, unblockUser } from "@/lib/moderation";
import { onCommentRemoved } from "@/lib/gamification";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { deletePrivate, deletePublicUrls } from "@/lib/r2";
import { notifyRealtime } from "@/lib/realtime";

// Reporting and blocking on the website, the same rules as the app (lib/moderation.js decides what is allowed).

// A student reports a post, comment or chat message to the school's creator.
export async function reportItem({ kind, targetId, reason, details } = {}) {
  const user = await requireUser("/learn/community");
  const gate = await rateLimit({ key: `report:${user.id}`, max: 30, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many reports. Try again in ${waitText(gate.retryAfter)}.` };
  return reportContent({ userId: user.id, kind, targetId, reason, details });
}

export async function blockPerson(userId) {
  const user = await requireUser("/learn/community");
  const gate = await rateLimit({ key: `block:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many tries. Try again in ${waitText(gate.retryAfter)}.` };
  const res = await blockUser({ userId: user.id, targetId: userId });
  if (res.ok) revalidatePath("/learn", "layout");
  return res;
}

export async function unblockPerson(userId) {
  const user = await requireUser("/learn/community");
  const res = await unblockUser({ userId: user.id, targetId: userId });
  revalidatePath("/learn", "layout");
  return res;
}

export async function myBlockedPeople() {
  const user = await requireUser("/learn/community");
  return { ok: true, people: await listBlocked({ userId: user.id }) };
}

// The creator (or a team member with Community) removes reported content, or dismisses the reports on it.
export async function resolveReport({ kind, targetId, action } = {}) {
  const { user, creator } = await requireModule("community", "/dashboard/community/reports");
  const res = await resolveReports({ creatorId: creator.id, userId: user.id, kind, targetId, action });
  if (!res.ok) return res;
  if (res.removedUrls?.length) await deletePublicUrls(res.removedUrls);
  if (res.removedPath) await deletePrivate([res.removedPath]);
  if (res.notify?.length) await notifyRealtime(res.notify);
  if (res.commentId) await onCommentRemoved({ commentId: res.commentId });
  revalidatePath("/dashboard/community", "layout");
  return { ok: true };
}
