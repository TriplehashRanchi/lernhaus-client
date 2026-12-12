import { Suspense } from "react";
import { connection } from "next/server";
import { requireLearner } from "@/lib/auth";
import { loadMenusForStudent } from "@/lib/channels";
import { loadChatSummary } from "@/lib/chat";
import { CommunityFrame } from "@/components/learn/community-frame";
import { ChannelMenu } from "@/components/community/channel-menu";
import { CommunityProvider } from "@/components/community/community-data";
import { CommunityFrameSkeleton } from "@/components/ui/page-skeletons";
import { CommunityRouteSkeleton } from "@/components/skeletons/route/community-route";

// A student's community: the sidebar is the community menu (the feed, and the channels they are in) instead of the
// usual student menu. The top bar comes from the layout above.
async function Frame({ children }) {
  await connection(); // the session is per request
  const user = await requireLearner("/learn/community");
  const menus = await loadMenusForStudent(user.id);
  const chatChannels = menus.flatMap((m) => [...m.ungrouped, ...m.groups.flatMap((g) => g.channels)]).filter((c) => c.messagesOn);
  const unread = await loadChatSummary({ userId: user.id, channelIds: chatChannels.map((c) => c.id) });
  return (
    <CommunityProvider value={{ canManage: false, basePath: "/learn/community", creator: null, courses: [], groups: [], channels: [] }}>
      <CommunityFrame menu={<ChannelMenu drawer menus={menus} unread={unread} meId={user.id} />}>{children}</CommunityFrame>
    </CommunityProvider>
  );
}

export default function CommunityLayout({ children }) {
  return (
    <Suspense fallback={
        <CommunityFrameSkeleton>
          <CommunityRouteSkeleton />
        </CommunityFrameSkeleton>
      }>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
