"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Clock, Copy, Eye, Flag, Heart, Link2, MessageCircle, MessageSquareOff, MoreHorizontal, Pencil, Pin, PinOff, Repeat2, Trash2, Users, ExternalLink } from "lucide-react";
import { likePost, recordPostView } from "@/app/community/actions";
import { pinPost, removePost, turnCommentsOff } from "@/app/dashboard/community/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CommentThread } from "@/components/community/comments";
import { EmbeddedPost } from "@/components/community/embedded-post";
import { ExpandableText } from "@/components/community/expandable-text";
import { ShareMenu } from "@/components/community/share-menu";
import { formatDateTime } from "@/lib/dates";
import { timeAgo } from "@/lib/community-text";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";
import { ReportDialog } from "@/components/moderation/report-dialog";

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// One to four pictures: a single one full width, two side by side, three or four in a grid.
function Images({ images }) {
  if (images.length === 0) return null;
  return (
    <div className={cn("mt-3 grid gap-1.5 overflow-hidden", images.length > 1 && "grid-cols-2")}>
      {images.map((img, i) => (
        <a
          key={img.id}
          href={img.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn("block overflow-hidden bg-slate-100", images.length === 3 && i === 0 && "col-span-2")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.url} alt="" className={cn("w-full object-cover", images.length === 1 ? "max-h-[32rem] object-contain" : "aspect-[4/3]")} />
        </a>
      ))}
    </div>
  );
}

const footerButton = "inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-[15px] text-slate-600 transition hover:bg-slate-100/70";

// A post, the same on both sides of the feed.
//   role "creator": the three-dot menu with pin, edit, remove...; the heart only shows the count.
//   role "student": can like and comment; the view of the post is counted once.
//   onEdit(post): the creator's "Edit post"
//   onRepost(post): the creator's "Repost" button (shown on live posts when this is given)
//   single: this card is the post's own page, so "View post" is left out
export function PostCard({ post: initial, role, onEdit, onRepost, single = false }) {
  const router = useRouter();
  const [post, setPost] = useState(initial);
  const [open, setOpen] = useState(single);
  const [pending, setPending] = useState(false);
  const [reporting, setReporting] = useState(null); // { kind, targetId } while the report window is open
  const cardRef = useRef(null);
  const seen = useRef(false);
  const isCreator = role === "creator";

  // A student's first look at the post is counted, once the card is mostly on screen.
  useEffect(() => {
    if (isCreator || post.scheduled || !cardRef.current) return;
    const el = cardRef.current;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !seen.current) {
          seen.current = true;
          recordPostView(post.id).catch(() => {});
          watch.disconnect();
        }
      },
      { threshold: 0.5 }
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [isCreator, post.id, post.scheduled]);

  const link = () => `${window.location.origin}/learn/community/${post.id}`;
  async function copy(value, done) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(done);
    } catch {
      toast.error("Could not copy.");
    }
  }

  async function like() {
    if (pending) return;
    // Show the change at once, then correct it with the server's answer.
    const before = post;
    setPost({ ...post, likedByMe: !post.likedByMe, likes: post.likes + (post.likedByMe ? -1 : 1) });
    setPending(true);
    try {
      const res = await likePost(post.id);
      if (res?.ok) setPost((p) => ({ ...p, likedByMe: res.liked, likes: res.likes }));
      else {
        setPost(before);
        toast.error(res?.error ?? "Could not save your like.");
      }
    } catch {
      setPost(before);
      toast.error("Network problem. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function run(fn, success) {
    try {
      const res = await fn();
      if (!res?.ok) {
        toast.error(res?.error ?? "Something went wrong.");
        return false;
      }
      if (success) toast.success(success);
      router.refresh();
      return true;
    } catch {
      toast.error("Network problem. Please try again.");
      return false;
    }
  }

  return (
    <article ref={cardRef} className="rounded-2xl border border-border bg-background">
      <div className="flex items-start gap-3 px-4 pt-4 sm:px-5">
        <Avatar className="size-11 shrink-0">
          {post.author.avatarUrl && <AvatarImage src={post.author.avatarUrl} alt="" />}
          <AvatarFallback className="bg-brand-100 font-semibold text-brand-700">{initials(post.author.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold leading-tight">{post.author.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {post.scheduled ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                <Clock className="h-3 w-3" aria-hidden /> Scheduled for {formatDateTime(post.publishAt)}
              </span>
            ) : (
              <span suppressHydrationWarning>{timeAgo(post.publishAt)}</span>
            )}
            {post.pinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <Pin className="h-3 w-3" aria-hidden /> Pinned
              </span>
            )}
            {isCreator && !post.audience.all && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                <Users className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{post.audience.courses.length ? post.audience.courses.map((c) => c.title).join(", ") : "No course"}</span>
              </span>
            )}
            {post.editedAt && <span className="text-xs">edited</span>}
          </p>
        </div>
        {isCreator && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Post options" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 outline-none transition hover:bg-slate-100/70 focus-visible:ring-3 focus-visible:ring-ring/50">
              <MoreHorizontal className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-2">
              <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2.5 text-[15px]" onClick={() => run(() => pinPost(post.id, !post.pinned), post.pinned ? "Post unpinned" : "Post pinned")}>
                {post.pinned ? <PinOff className="h-5 w-5" aria-hidden /> : <Pin className="h-5 w-5" aria-hidden />}
                {post.pinned ? "Unpin post" : "Pin post"}
              </DropdownMenuItem>
              {!single && (
                <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2.5 text-[15px]" render={<Link href={`/dashboard/community/${post.id}`} />}>
                  <ExternalLink className="h-5 w-5" aria-hidden /> View post
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2.5 text-[15px]" onClick={() => copy(link(), "Link copied")}>
                <Link2 className="h-5 w-5" aria-hidden /> Copy link
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2.5 text-[15px]" onClick={() => copy(post.body, "Caption copied")}>
                <Copy className="h-5 w-5" aria-hidden /> Copy caption
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-3 rounded-lg px-3 py-2.5 text-[15px]"
                onClick={() => run(() => turnCommentsOff(post.id, !post.commentsOff), post.commentsOff ? "Comments turned on" : "Comments turned off")}
              >
                <MessageSquareOff className="h-5 w-5" aria-hidden /> {post.commentsOff ? "Enable comments" : "Disable comments"}
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2.5 text-[15px]" onClick={() => onEdit?.(post)}>
                <Pencil className="h-5 w-5" aria-hidden /> Edit post
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="gap-3 rounded-lg px-3 py-2.5 text-[15px]"
                onClick={async () => (await askConfirm({ title: "Remove post", message: "Are you sure you want to remove this post? Its comments and likes are removed too.", action: "Remove" })) && run(() => removePost(post.id), "Post removed")}
              >
                <Trash2 className="h-5 w-5" aria-hidden /> Remove post
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {!isCreator && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Post options" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 outline-none transition hover:bg-slate-100/70 focus-visible:ring-3 focus-visible:ring-ring/50">
              <MoreHorizontal className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 p-2">
              <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2.5 text-[15px]" onClick={() => setReporting({ kind: "POST", targetId: post.id })}>
                <Flag className="h-5 w-5" aria-hidden /> Report post
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {!isCreator && <ReportDialog target={reporting} onClose={() => setReporting(null)} />}

      <div className="px-4 pb-1 sm:px-5">
        {post.body && <ExpandableText text={post.body} className="mt-3 whitespace-pre-wrap break-words text-base leading-relaxed" />}
        <Images images={post.images} />
        {post.repost && <EmbeddedPost repost={post.repost} href={post.repost.missing ? undefined : isCreator ? `/dashboard/community/${post.repost.id}` : `/learn/community/${post.repost.id}`} />}
      </div>

      <div className="flex items-center gap-1 px-3 py-3 sm:px-4">
        {isCreator ? (
          <span className={cn(footerButton, "hover:bg-transparent")} aria-label={`${post.likes} likes`}>
            <Heart className="h-6 w-6" aria-hidden /> {post.likes}
          </span>
        ) : (
          <button type="button" onClick={like} aria-pressed={post.likedByMe} aria-label={post.likedByMe ? "Unlike" : "Like"} className={footerButton}>
            <Heart className={cn("h-6 w-6", post.likedByMe && "fill-red-500 text-red-500")} aria-hidden /> {post.likes}
          </button>
        )}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Comments" className={cn(footerButton, open && "bg-slate-100")}>
          <MessageCircle className="h-6 w-6" aria-hidden /> {post.comments}
        </button>
        <span className="inline-flex items-center gap-2 px-2 py-1.5 text-[15px] text-slate-600" aria-label={`${post.views} views`}>
          <Eye className="h-6 w-6" aria-hidden /> {post.views}
        </span>
        <div className="ml-auto">
          <ShareMenu postId={post.id} body={post.body} className={footerButton} />
        </div>
        {isCreator && onRepost && !post.scheduled && (
          <button type="button" onClick={() => onRepost(post)} className={footerButton}>
            <Repeat2 className="h-5 w-5" aria-hidden /> Repost
          </button>
        )}
      </div>

      {open && <CommentThread postId={post.id} commentsOff={post.commentsOff} onCount={(n) => setPost((p) => ({ ...p, comments: n }))} />}
    </article>
  );
}
