import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { MessagesSquare } from "lucide-react";
import { requireLearner } from "@/lib/auth";
import { creatorsOfStudent, loadFeed } from "@/lib/community";
import { EmptyState } from "@/components/empty-state";
import { Feed } from "@/components/community/feed";
import { FullPageSpinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export const metadata = { title: "Community" };

// A student's feed: the posts of the creator they learn from. With courses from several creators there
// is one feed each, picked with the chips at the top.
async function Community({ searchParams }) {
  await connection(); // the session is per request
  const user = await requireLearner("/learn/community");
  const sp = await searchParams;
  const creators = await creatorsOfStudent(user.id);

  if (creators.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-5 text-2xl font-semibold tracking-tight">Community</h1>
        <EmptyState icon={MessagesSquare} title="No community yet" description="When you join a course, the creator's posts will show up here." />
      </div>
    );
  }

  const current = creators.find((c) => c.id === sp?.creator) ?? creators[0];
  const { posts, hasMore } = await loadFeed({ creatorId: current.id, viewerId: user.id, mode: "student" });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Community</h1>
      {creators.length > 1 && (
        <nav aria-label="Choose a creator" className="mb-4 flex flex-wrap gap-2">
          {creators.map((c) => (
            <Link
              key={c.id}
              href={`/learn/community?creator=${c.id}`}
              aria-current={c.id === current.id ? "page" : undefined}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition",
                c.id === current.id ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {c.displayName}
            </Link>
          ))}
        </nav>
      )}
      <Feed key={current.id} mode="student" creatorId={current.id} initialPosts={posts} initialHasMore={hasMore} />
    </div>
  );
}

export default function CommunityPage({ searchParams }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Community searchParams={searchParams} />
    </Suspense>
  );
}
