import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadFeed } from "@/lib/community";
import { Feed } from "@/components/community/feed";

export const metadata = { title: "Community" };

// The creator's feed: the post bar at the top, the filters, then every post (live and scheduled).
export default async function CommunityPage({ searchParams }) {
  const { user, creator } = await requireModule("community", "/dashboard/community");
  const sp = await searchParams;
  const filter = ["pinned", "scheduled"].includes(sp?.filter) ? sp.filter : "all";
  const { posts, hasMore } = await loadFeed({ creatorId: creator.id, viewerId: user.id, mode: "creator", filter });
  // The courses a post can be limited to (archived ones are left out).
  const courses = await db.course.findMany({ where: { creatorId: creator.id, status: { not: "ARCHIVED" } }, select: { id: true, title: true, status: true }, orderBy: { title: "asc" } });

  // When anything about the posts changes the page is refreshed; a new key makes the list start again
  // from the fresh data instead of keeping the old copy.
  const version = `${filter}|` + posts.map((p) => `${p.id}:${p.pinned}:${p.commentsOff}:${p.editedAt ?? ""}:${p.scheduled}`).join(",");

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Feed</h1>
      <Feed
        key={version}
        mode="creator"
        filter={filter}
        initialPosts={posts}
        initialHasMore={hasMore}
        courses={courses}
        creator={{ name: creator.displayName, avatarUrl: creator.avatarUrl }}
      />
    </div>
  );
}
