import { loadMenusForStudent } from "@/lib/channels";
import { loadChatSummary } from "@/lib/chat";
import { json, mobileUser } from "@/lib/mobile-api";

// GET: the community sidebar, like the website's: one block per school the student learns from, with its channel
// groups, channels and links, plus the unread numbers of chats and direct messages.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const menus = await loadMenusForStudent(who.user.id);
  const chatIds = menus.flatMap((m) => [...m.ungrouped, ...m.groups.flatMap((g) => g.channels)]).filter((c) => c.messagesOn).map((c) => c.id);
  const unread = await loadChatSummary({ userId: who.user.id, channelIds: chatIds });
  return json({ menus, unread });
}
