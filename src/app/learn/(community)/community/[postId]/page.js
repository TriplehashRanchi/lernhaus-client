import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireLearner } from "@/lib/auth";
import { loadPost } from "@/lib/community";
import { PostCard } from "@/components/community/post-card";
import { FeedSkeleton } from "@/components/ui/page-skeletons";

export const metadata = { title: "Post", robots: { index: false } };

// One post on its own page: the link a student gets from "Share". Anyone who is not a student of that
// creator, and anyone asking for a post that is still scheduled, gets a not-found page.
async function Post({ params }) {
  await connection(); // the session is per request
  const { postId } = await params;
  const user = await requireLearner(`/learn/community/${postId}`);
  const found = await loadPost({ postId, userId: user.id });
  if (!found || found.role !== "student") notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/learn/community" className="inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to community
      </Link>
      <PostCard post={found.post} role="student" single />
    </div>
  );
}

export default function PostPage({ params }) {
  return (
    <Suspense fallback={<FeedSkeleton items={2} />}>
      <Post params={params} />
    </Suspense>
  );
}
