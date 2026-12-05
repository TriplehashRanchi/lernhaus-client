import { notFound, redirect } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadChannel } from "@/lib/channels";
import { loadChannelFeed } from "@/lib/community";
import { ChannelHeader } from "@/components/community/channel-header";
import { Feed } from "@/components/community/feed";

export const metadata = { title: "Channel" };

// One of the creator's channels: its header and its own feed.
export default async function ChannelPage({ params, searchParams }) {
  const { channelId } = await params;
  const { user, creator } = await requireModule("community", `/dashboard/community/c/${channelId}`);
  const found = await loadChannel({ channelId, userId: user.id });
  if (!found || found.role !== "creator") notFound();
  // A channel with only a chat has no feed page.
  if (!found.channel.feedOn) redirect(`/dashboard/community/c/${channelId}/messages`);

  const sp = await searchParams;
  const filter = ["pinned", "scheduled"].includes(sp?.filter) ? sp.filter : "all";
  const { posts, hasMore } = await loadChannelFeed({ channelId, userId: user.id, filter });
  const courses = await db.course.findMany({ where: { creatorId: creator.id, status: { not: "ARCHIVED" } }, select: { id: true, title: true, status: true }, orderBy: { title: "asc" } });
  const version = `${channelId}|${filter}|` + posts.map((p) => `${p.id}:${p.pinned}:${p.commentsOff}:${p.editedAt ?? ""}:${p.scheduled}`).join(",");

  return (
    <>
      <ChannelHeader key={`${channelId}:${found.channel.name}:${found.channel.visibility}`} channel={found.channel} />
      <div className="mx-auto mt-6 max-w-2xl">
      <Feed
        key={version}
        mode="creator"
        filter={filter}
        channelId={channelId}
        initialPosts={posts}
        initialHasMore={hasMore}
        courses={courses}
        creator={{ name: creator.displayName, avatarUrl: creator.avatarUrl }}
      />
      </div>
    </>
  );
}
