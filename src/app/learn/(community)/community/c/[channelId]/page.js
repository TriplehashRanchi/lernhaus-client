import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { requireStudent } from "@/lib/auth";
import { loadChannel } from "@/lib/channels";
import { loadChannelFeed } from "@/lib/community";
import { ChannelHeader } from "@/components/community/channel-header";
import { Feed } from "@/components/community/feed";
import { FeedSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Channel", robots: { index: false } };

// A channel a student is in: its header and its posts. Anyone who is not a member, or when the channel is hidden,
// gets a not-found page.
async function Channel({ params }) {
  await connection(); // the session is per request
  const { channelId } = await params;
  const user = await requireStudent(`/learn/community/c/${channelId}`);
  const found = await loadChannel({ channelId, userId: user.id });
  if (!found || found.role !== "student") notFound();
  // A channel with only a chat has no feed page.
  if (!found.channel.feedOn) redirect(`/learn/community/c/${channelId}/messages`);
  const { posts, hasMore } = await loadChannelFeed({ channelId, userId: user.id });

  return (
    <>
      <ChannelHeader channel={found.channel} />
      <div className="mx-auto mt-6 max-w-2xl">
        <Feed key={channelId} mode="student" channelId={channelId} initialPosts={posts} initialHasMore={hasMore} />
      </div>
    </>
  );
}

export default function ChannelPage({ params }) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <Channel params={params} />
    </Suspense>
  );
}
