import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireStudent } from "@/lib/auth";
import { loadChannel } from "@/lib/channels";
import { listChannelChats, listInboxForStudent, loadMessages } from "@/lib/chat";
import { ChatRoom } from "@/components/chat/chat-room";
import { ChannelPaneHeader } from "@/components/community/channel-info";
import { Inbox } from "@/components/chat/inbox";
import { FeedSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Messages", robots: { index: false } };

// A channel's chat, opened inside the Messages page, for a student who is in the channel.
async function Chat({ params }) {
  await connection(); // the session is per request
  const { channelId } = await params;
  const user = await requireStudent(`/learn/community/messages/channel/${channelId}`);
  const found = await loadChannel({ channelId, userId: user.id });
  if (!found || found.role !== "student" || !found.channel.messagesOn) notFound();
  const [items, channelChats, initial] = await Promise.all([listInboxForStudent({ userId: user.id }), listChannelChats({ userId: user.id }), loadMessages({ scope: "channel", id: channelId, userId: user.id })]);
  const { channel } = found;

  return (
    <Inbox role="student" items={items} channelChats={channelChats} active={{ kind: "channel", id: channelId }} basePath="/learn/community" meId={user.id}>
      <div className="flex h-full min-h-0 flex-col">
        <ChannelPaneHeader channel={channel} canManage={false} basePath="/learn/community" />
        <ChatRoom key={channelId} scope="channel" id={channelId} initial={initial} notice="Only the creator can write in this chat." className="min-h-0 flex-1" />
      </div>
    </Inbox>
  );
}

export default function ChannelChatInInboxPage({ params }) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Chat params={params} />
    </Suspense>
  );
}
