import { Suspense } from "react";
import { connection } from "next/server";
import { requireStudent } from "@/lib/auth";
import { listChannelChats, listInboxForStudent } from "@/lib/chat";
import { Inbox } from "@/components/chat/inbox";
import { FeedSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Messages", robots: { index: false } };

// A student's direct messages: one entry for each creator they learn from.
async function Messages() {
  await connection(); // the session is per request
  const user = await requireStudent("/learn/community/messages");
  const [items, channelChats] = await Promise.all([listInboxForStudent({ userId: user.id }), listChannelChats({ userId: user.id })]);
  return <Inbox role="student" items={items} channelChats={channelChats} active={null} basePath="/learn/community" meId={user.id} />;
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Messages />
    </Suspense>
  );
}
