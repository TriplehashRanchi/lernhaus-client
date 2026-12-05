import { requireModule } from "@/lib/auth";
import { loadStudentsForPicker } from "@/lib/channels";
import { listChannelChats, listInboxForCreator } from "@/lib/chat";
import { Inbox } from "@/components/chat/inbox";

export const metadata = { title: "Messages" };

// The creator's direct messages: every conversation, and a way to start one with a student.
export default async function MessagesPage() {
  const { user, creator } = await requireModule("community", "/dashboard/community/messages");
  const [items, channelChats, students] = await Promise.all([listInboxForCreator({ creatorId: creator.id, userId: user.id }), listChannelChats({ userId: user.id, creatorId: creator.id }), loadStudentsForPicker(creator.id)]);
  return <Inbox role="creator" items={items} channelChats={channelChats} active={null} basePath="/dashboard/community" students={students} meId={user.id} />;
}
