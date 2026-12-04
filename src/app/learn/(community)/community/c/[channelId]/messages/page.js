import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireStudent } from "@/lib/auth";
import { loadChannel } from "@/lib/channels";
import { loadMessages } from "@/lib/chat";
import { ChannelHeader } from "@/components/community/channel-header";
import { ChatRoom } from "@/components/chat/chat-room";
import { FeedSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Channel chat", robots: { index: false } };

// A channel's live chat, for a student who is in the channel. Anyone else, or a channel without a chat, gets a not-found page.
async function Chat({ params }) {
  await connection(); // the session is per request
  const { channelId } = await params;
  const user = await requireStudent(`/learn/community/c/${channelId}/messages`);
  const found = await loadChannel({ channelId, userId: user.id });
  if (!found || found.role !== "student" || !found.channel.messagesOn) notFound();
  const initial = await loadMessages({ scope: "channel", id: channelId, userId: user.id });

  return (
    <div className="chat-page">
      <ChannelHeader flush channel={found.channel} />
      <ChatRoom key={channelId} scope="channel" id={channelId} initial={initial} notice="Only the creator can write in this chat." className="min-h-0 flex-1" />
    </div>
  );
}

export default function ChannelChatPage({ params }) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Chat params={params} />
    </Suspense>
  );
}
