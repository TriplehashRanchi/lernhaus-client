import { Suspense } from "react";
import { connection } from "next/server";
import { requireModule } from "@/lib/auth";
import { dashboardUser } from "@/lib/team";
import { db } from "@/lib/db";
import { loadMenuForCreator } from "@/lib/channels";
import { loadChatSummary } from "@/lib/chat";
import { countOpenReports } from "@/lib/moderation";
import { AuthProvider } from "@/components/auth-provider";
import { ChannelMenu } from "@/components/community/channel-menu";
import { CommunityProvider } from "@/components/community/community-data";
import { DashboardNav } from "@/components/dashboard/nav";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { CommunityFrameSkeleton } from "@/components/ui/page-skeletons";
import { CommunityRouteSkeleton } from "@/components/skeletons/route/community-route";

// The community has its own frame: the usual top bar, with the community menu (feed, channel groups, channels) as
// the sidebar instead of the dashboard menu.
async function Shell({ children }) {
  await connection(); // the session is per request
  const { user, creator, member } = await requireModule("community", "/dashboard/community");
  const authUser = dashboardUser({ user, creator, member });
  const [menu, courses] = await Promise.all([
    loadMenuForCreator(creator.id),
    // The courses a post or a channel can be limited to (archived ones are left out).
    db.course.findMany({ where: { creatorId: creator.id, status: { not: "ARCHIVED" } }, select: { id: true, title: true, status: true }, orderBy: { title: "asc" } }),
  ]);
  const allChannels = [...menu.ungrouped, ...menu.groups.flatMap((g) => g.channels)];
  // The unread messages of the chat channels, and of the direct messages.
  const [unread, reports] = await Promise.all([loadChatSummary({ userId: user.id, channelIds: allChannels.filter((c) => c.messagesOn).map((c) => c.id) }), countOpenReports(creator.id)]);
  // Only channels with a feed can be posted into.
  const channels = allChannels.filter((c) => c.feedOn !== false).map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, imageUrl: c.imageUrl, visibility: c.visibility }));

  return (
    <AuthProvider initialUser={authUser}>
      <CommunityProvider
        value={{
          canManage: true,
          basePath: "/dashboard/community",
          creator: { name: creator.displayName, avatarUrl: creator.avatarUrl },
          courses,
          groups: menu.groups.map((g) => ({ id: g.id, name: g.name })),
          channels,
        }}
      >
        <div className="flex min-h-screen flex-col bg-surface">
          <DashboardTopbar
            menu={
              <div className="px-2 py-3">
                <DashboardNav allowed={authUser.allowed} isOwner={authUser.isOwner} demo={authUser.demo} />
              </div>
            }
          />
          <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
            <aside className="border-b border-border bg-background md:flex md:h-full md:w-80 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
              <div className="side-scroll px-2 py-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:py-4">
                <ChannelMenu menus={[{ creator: null, ...menu }]} unread={unread} meId={user.id} reports={reports} />
              </div>
            </aside>
            <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">{children}</main>
          </div>
        </div>
      </CommunityProvider>
    </AuthProvider>
  );
}

export default function CommunityLayout({ children }) {
  return (
    <Suspense fallback={
        <CommunityFrameSkeleton topbar>
          <CommunityRouteSkeleton creator />
        </CommunityFrameSkeleton>
      }>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
