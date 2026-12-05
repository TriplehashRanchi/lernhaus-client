import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { loadChannel } from "@/lib/channels";
import { loadMessages } from "@/lib/chat";
import { ChannelHeader } from "@/components/community/channel-header";
import { ChatRoom } from "@/components/chat/chat-room";

export const metadata = { title: "Channel chat" };

// A channel's live chat, for the creator.
export default async function ChannelChatPage({ params }) {
  const { channelId } = await params;
  const { user } = await requireModule("community", `/dashboard/community/c/${channelId}/messages`);
  const found = await loadChannel({ channelId, userId: user.id });
  if (!found || found.role !== "creator" || !found.channel.messagesOn) notFound();
  const initial = await loadMessages({ scope: "channel", id: channelId, userId: user.id });

  return (
    // The chat fills the whole area under the channel's header and tabs.
    <div className="chat-page">
      <ChannelHeader flush key={`${channelId}:${found.channel.name}:${found.channel.visibility}:${found.channel.feedOn}:${found.channel.messagesOn}`} channel={found.channel} />
      <ChatRoom key={channelId} scope="channel" id={channelId} initial={initial} className="min-h-0 flex-1" />
    </div>
  );
}
