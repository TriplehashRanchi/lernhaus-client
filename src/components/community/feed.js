"use client";

import { useState } from "react";
import Link from "next/link";
import { MessagesSquare, Plus, PlusCircle } from "lucide-react";
import { loadMoreStudentPosts } from "@/app/community/actions";
import { loadMoreCreatorPosts } from "@/app/dashboard/community/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { EmptyBox } from "@/components/community/empty-box";
import { useCommunity } from "@/components/community/community-data";
import { PostCard } from "@/components/community/post-card";
import { PostDialog } from "@/components/community/post-dialog";
import { cn } from "@/lib/utils";

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pinned", label: "Pinned" },
  { value: "scheduled", label: "Scheduled" },
];

// The feed. The creator's version has the "Share what's on your mind…" bar, the filters and the
// post window; the student's is only the list. `initialPosts` is the first page from the server;
// "Load more" fetches the next ones.
//   mode "creator": creator = { name, avatarUrl }, courses = [{ id, title, status }] for "who can see this", filter = "all" | "pinned" | "scheduled"
//   mode "student": the posts of all the creators the student learns from, in one list
//   channelId: show (and post into) that channel instead of the main feed
export function Feed({ mode, initialPosts, initialHasMore, creator, courses, filter = "all", channelId = "" }) {
  const { basePath, channels } = useCommunity();
  const home = channelId ? `${basePath}/c/${channelId}` : basePath;
  const [posts, setPosts] = useState(initialPosts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState({ open: false, post: null, repostOf: null });
  const isCreator = mode === "creator";

  async function more() {
    setLoading(true);
    try {
      const res = isCreator ? await loadMoreCreatorPosts({ filter, skip: posts.length, channelId }) : await loadMoreStudentPosts({ skip: posts.length, channelId });
      if (res?.ok) {
        setPosts((x) => [...x, ...res.posts.filter((p) => !x.some((y) => y.id === p.id))]);
        setHasMore(res.hasMore);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {isCreator && (
        <>
          <button
            type="button"
            onClick={() => setDialog({ open: true, post: null, repostOf: null })}
            className="flex w-full items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3.5 text-left transition hover:bg-slate-50"
          >
            <Avatar className="size-10 shrink-0">
              {creator.avatarUrl && <AvatarImage src={creator.avatarUrl} alt="" />}
              <AvatarFallback className="bg-brand-100 font-semibold text-brand-700">{initials(creator.name)}</AvatarFallback>
            </Avatar>
            <span className="flex-1 text-base text-muted-foreground">Share what&apos;s on your mind…</span>
            <PlusCircle className="h-6 w-6 text-slate-700" aria-hidden />
          </button>

          <nav aria-label="Filter posts" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Link
                key={f.value}
                href={f.value === "all" ? home : `${home}?filter=${f.value}`}
                aria-current={filter === f.value ? "page" : undefined}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-sm transition",
                  filter === f.value ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {f.label}
              </Link>
            ))}
          </nav>
        </>
      )}

      {posts.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          illustration={<EmptyBox className="mx-auto h-40 w-auto" />}
          className="border-0 bg-transparent"
          titleClassName="text-2xl font-bold tracking-tight text-foreground"
          descriptionClassName="mt-3 max-w-xl text-base leading-relaxed"
          title={isCreator ? (filter === "all" ? "Start creating content!" : "Nothing here yet") : "No posts yet"}
          description={
            isCreator
              ? filter === "all"
                ? "Share an update with your students. They can like and comment on your posts."
                : filter === "scheduled"
                  ? "Posts you schedule for later will wait here until their time."
                  : "Pin a post from its menu and it will show here."
              : "When your creator shares something, you will see it here."
          }
          action={
            isCreator && filter === "all" ? (
              <Button
                type="button"
                onClick={() => setDialog({ open: true, post: null, repostOf: null })}
                className="h-9 px-4 text-sm font-semibold"
              >
                <Plus aria-hidden /> Create a post
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} role={mode} onEdit={(post) => setDialog({ open: true, post, repostOf: null })} onRepost={(post) => setDialog({ open: true, post: null, repostOf: post })} />
          ))}
          {hasMore && (
            <div className="text-center">
              <button type="button" onClick={more} disabled={loading} className="h-11 rounded-xl border border-border bg-background px-6 text-sm font-semibold hover:bg-muted disabled:opacity-50">
                {loading ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </div>
      )}

      {isCreator && <PostDialog open={dialog.open} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} post={dialog.post} repostOf={dialog.repostOf} creator={creator} courses={courses} channels={channels} defaultChannelId={channelId} />}
    </div>
  );
}
