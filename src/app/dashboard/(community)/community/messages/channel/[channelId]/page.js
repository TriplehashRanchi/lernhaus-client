import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { loadChannel, loadStudentsForPicker } from "@/lib/channels";
import { listChannelChats, listInboxForCreator, loadMessages } from "@/lib/chat";
import { ChatRoom } from "@/components/chat/chat-room";
import { ChannelPaneHeader } from "@/components/community/channel-info";
import { Inbox } from "@/components/chat/inbox";

export const metadata = { title: "Messages" };

// A channel's chat, opened inside the Messages page.
export default async function ChannelChatInInbox({ params }) {
  const { channelId } = await params;
  const { user, creator } = await requireModule("community", `/dashboard/community/messages/channel/${channelId}`);
  const found = await loadChannel({ channelId, userId: user.id });
  if (!found || found.role !== "creator" || !found.channel.messagesOn) notFound();
  const [items, channelChats, students, initial] = await Promise.all([
    listInboxForCreator({ creatorId: creator.id, userId: user.id }),
    listChannelChats({ userId: user.id, creatorId: creator.id }),
    loadStudentsForPicker(creator.id),
    loadMessages({ scope: "channel", id: channelId, userId: user.id }),
  ]);
  const { channel } = found;

  return (
    <Inbox role="creator" items={items} channelChats={channelChats} active={{ kind: "channel", id: channelId }} basePath="/dashboard/community" students={students} meId={user.id}>
      <div className="flex h-full min-h-0 flex-col">
        <ChannelPaneHeader channel={channel} canManage={true} basePath="/dashboard/community" />
        <ChatRoom key={channelId} scope="channel" id={channelId} initial={initial} className="min-h-0 flex-1" />
      </div>
    </Inbox>
  );
}
