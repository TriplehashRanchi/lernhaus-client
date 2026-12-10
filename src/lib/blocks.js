import { db } from "@/lib/db";

// The people this user has blocked: their comments and chat messages are left out of what this user is shown.
// Kept apart from lib/moderation.js so the comment and chat code can use it without importing each other.
export async function blockedIds(userId) {
  if (!userId) return [];
  const rows = await db.userBlock.findMany({ where: { blockerId: userId }, select: { blockedId: true } });
  return rows.map((r) => r.blockedId);
}

// A where-clause piece that leaves out rows written by the people this user blocked (empty when there are none).
export async function notBlocked(userId) {
  const ids = await blockedIds(userId);
  return ids.length ? { userId: { notIn: ids } } : {};
}
