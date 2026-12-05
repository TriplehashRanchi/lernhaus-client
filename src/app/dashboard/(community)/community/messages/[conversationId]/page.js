import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadStudentsForPicker } from "@/lib/channels";
import { listChannelChats, listInboxForCreator, loadMessages } from "@/lib/chat";
import { studentDisplayName } from "@/lib/certificates";
import { ChatRoom } from "@/components/chat/chat-room";
import { Inbox, PaneHeader } from "@/components/chat/inbox";

export const metadata = { title: "Messages" };

// One conversation with a student.
export default async function ConversationPage({ params }) {
  const { conversationId } = await params;
  const { user, creator } = await requireModule("community", `/dashboard/community/messages/${conversationId}`);
  const conversation = await db.conversation.findFirst({ where: { id: conversationId, creatorId: creator.id }, include: { student: { select: { id: true, name: true, email: true, avatarUrl: true } } } });
  if (!conversation) notFound();
  const [items, channelChats, students, initial] = await Promise.all([
    listInboxForCreator({ creatorId: creator.id, userId: user.id }),
    listChannelChats({ userId: user.id, creatorId: creator.id }),
    loadStudentsForPicker(creator.id),
    loadMessages({ scope: "dm", id: conversationId, userId: user.id }),
  ]);
  if (!initial) notFound();
  const person = { name: studentDisplayName(conversation.student), avatarUrl: conversation.student.avatarUrl };

  return (
    <Inbox role="creator" items={items} channelChats={channelChats} active={{ kind: "dm", id: conversationId }} basePath="/dashboard/community" students={students} meId={user.id}>
      <div className="flex h-full flex-col">
        <PaneHeader person={person} subtitle="Direct message" basePath="/dashboard/community" />
        <ChatRoom key={conversationId} scope="dm" id={conversationId} initial={initial} className="min-h-0 flex-1" />
      </div>
    </Inbox>
  );
}
