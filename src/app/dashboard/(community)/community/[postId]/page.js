import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { loadPost } from "@/lib/community";
import { PostCard } from "@/components/community/post-card";

export const metadata = { title: "Post" };

// One post on its own page, for the creator who wrote it.
export default async function CreatorPostPage({ params }) {
  const { postId } = await params;
  const { user } = await requireModule("community", `/dashboard/community/${postId}`);
  const found = await loadPost({ postId, userId: user.id });
  if (!found || found.role !== "creator") notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/dashboard/community" className="inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to community
      </Link>
      <PostCard post={found.post} role="creator" single />
    </div>
  );
}
