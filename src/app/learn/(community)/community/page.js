import { Suspense } from "react";
import { connection } from "next/server";
import { MessagesSquare } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { creatorsOfStudent, loadStudentFeed } from "@/lib/community";
import { EmptyState } from "@/components/empty-state";
import { Feed } from "@/components/community/feed";
import { MenuToggle } from "@/components/learn/community-frame";
import Loading from "./loading";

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
        <div className="mb-5 flex items-center gap-3">
          <MenuToggle />
          <h1 className="text-2xl font-semibold tracking-tight">Feed</h1>
        </div>
        <EmptyState icon={MessagesSquare} title="No community yet" description="When you join a course, the creator's posts will show up here." />
      </div>
    );
  }

  const { posts, hasMore } = await loadStudentFeed({ userId: user.id });

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center gap-3">
        <MenuToggle />
        <h1 className="text-2xl font-semibold tracking-tight">Feed</h1>
      </div>
      <Feed mode="student" initialPosts={posts} initialHasMore={hasMore} />
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Community />
    </Suspense>
  );
}
