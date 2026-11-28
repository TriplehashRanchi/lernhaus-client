import { Suspense } from "react";
import { connection } from "next/server";
import { MessagesSquare } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { creatorsOfStudent, loadStudentFeed } from "@/lib/community";
import { EmptyState } from "@/components/empty-state";
import { Feed } from "@/components/community/feed";
import { FullPageSpinner } from "@/components/ui/spinner";

export const metadata = { title: "Community" };

// A student's feed: the posts of every creator they have bought a course from, in one list. Each post
// shows its creator's name and picture.
async function Community() {
  await connection(); // the session is per request
  const user = await requireStudent("/learn/community");
  const creators = await creatorsOfStudent(user.id);

  if (creators.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-5 text-2xl font-semibold tracking-tight">Community</h1>
        <EmptyState icon={MessagesSquare} title="No community yet" description="When you join a course, the creator's posts will show up here." />
      </div>
    );
  }

  const { posts, hasMore } = await loadStudentFeed({ userId: user.id });

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">Community</h1>
      <Feed mode="student" initialPosts={posts} initialHasMore={hasMore} />
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Community />
    </Suspense>
  );
}
