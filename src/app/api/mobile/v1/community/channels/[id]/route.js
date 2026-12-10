import { countChannelMembers, loadChannel } from "@/lib/channels";
import { loadChannelFeed } from "@/lib/community";
import { fail, json, mobileUser } from "@/lib/mobile-api";

// GET ?skip=N: a channel the student is in (with how many people are in it), and one page of its posts (empty when the
// channel has no feed).
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const found = await loadChannel({ channelId: String(id ?? ""), userId: who.user.id });
  if (!found || found.role !== "student") return fail("This channel was not found.", 404, { code: "not_found" });
  const c = found.channel;
  const members = await countChannelMembers({ channelId: c.id, userId: who.user.id });
  const channel = { id: c.id, name: c.name, emoji: c.emoji, imageUrl: c.imageUrl, creatorName: c.creatorName, creatorAvatarUrl: c.creatorAvatarUrl, feedOn: c.feedOn, messagesOn: c.messagesOn, studentsCanWrite: c.studentsCanWrite, members };
  if (!c.feedOn) return json({ channel, posts: [], hasMore: false });
  const skip = Math.max(0, Math.floor(Number(new URL(request.url).searchParams.get("skip")) || 0));
  const page = await loadChannelFeed({ channelId: c.id, userId: who.user.id, skip });
  return json({ channel, ...(page ?? { posts: [], hasMore: false }) });
}
