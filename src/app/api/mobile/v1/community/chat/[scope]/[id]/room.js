import { db } from "@/lib/db";

export const scopeOf = (value) => (value === "dm" ? "dm" : "channel");

// The name and picture at the top of a chat: the channel's, or the school's for a direct conversation.
export async function roomTitle(scope, id) {
  if (scope === "channel") {
    const c = await db.channel.findUnique({ where: { id }, select: { name: true, emoji: true, imageUrl: true } });
    return c ? { name: c.name, emoji: c.emoji || null, avatarUrl: c.imageUrl } : null;
  }
  const c = await db.conversation.findUnique({ where: { id }, select: { creator: { select: { displayName: true, avatarUrl: true } } } });
  return c ? { name: c.creator.displayName, emoji: null, avatarUrl: c.creator.avatarUrl } : null;
}
