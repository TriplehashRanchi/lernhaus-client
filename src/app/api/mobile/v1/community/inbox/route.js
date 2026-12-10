import { listChannelChats, listInboxForStudent } from "@/lib/chat";
import { json, mobileUser } from "@/lib/mobile-api";

// GET: the student's messages page: one conversation per school they learn from (id is null until the first message),
// and the channel chats they are in, each with the last message and the unread number.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const [conversations, channels] = await Promise.all([listInboxForStudent({ userId: who.user.id }), listChannelChats({ userId: who.user.id })]);
  return json({ conversations, channels: channels.map(({ hidden, ...c }) => c) });
}
