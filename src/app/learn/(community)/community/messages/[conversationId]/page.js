import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { listChannelChats, listInboxForStudent, loadMessages } from "@/lib/chat";
import { ChatRoom } from "@/components/chat/chat-room";
import { Inbox, PaneHeader } from "@/components/chat/inbox";
import { FeedSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Messages", robots: { index: false } };

// One conversation with a creator. Anyone else asking for it gets a not-found page.
async function Conversation({ params }) {
  await connection(); // the session is per request
  const { conversationId } = await params;
  const user = await requireStudent(`/learn/community/messages/${conversationId}`);
  const conversation = await db.conversation.findFirst({ where: { id: conversationId, studentId: user.id }, include: { creator: { select: { displayName: true, avatarUrl: true } } } });
  if (!conversation) notFound();
  const [items, channelChats, initial] = await Promise.all([listInboxForStudent({ userId: user.id }), listChannelChats({ userId: user.id }), loadMessages({ scope: "dm", id: conversationId, userId: user.id })]);
  if (!initial) notFound();

  return (
    <Inbox role="student" items={items} channelChats={channelChats} active={{ kind: "dm", id: conversationId }} basePath="/learn/community" meId={user.id}>
      <div className="flex h-full flex-col">
        <PaneHeader person={{ name: conversation.creator.displayName, avatarUrl: conversation.creator.avatarUrl }} subtitle="Direct message" basePath="/learn/community" />
        <ChatRoom key={conversationId} scope="dm" id={conversationId} initial={initial} className="min-h-0 flex-1" />
      </div>
    </Inbox>
  );
}

export default function ConversationPage({ params }) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Conversation params={params} />
    </Suspense>
  );
}
