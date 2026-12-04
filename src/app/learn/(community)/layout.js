import { Suspense } from "react";
import { connection } from "next/server";
import { requireLearner } from "@/lib/auth";
import { loadMenusForStudent } from "@/lib/channels";
import { loadChatSummary } from "@/lib/chat";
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
      <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
        <aside className="side-scroll border-b border-border bg-background md:h-full md:w-80 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r">
          <div className="px-2 py-3 md:py-4">
            <ChannelMenu menus={menus} unread={unread} meId={user.id} />
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
      </div>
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
