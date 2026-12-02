"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Camera, ChevronDown, Clock, Globe2, Users, X } from "lucide-react";
import { savePost } from "@/app/dashboard/community/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AudiencePicker } from "@/components/community/audience-picker";
import { ChannelPicker } from "@/components/community/channel-picker";
import { EmbeddedPost } from "@/components/community/embedded-post";
import { MAX_IMAGES, POST_MAX } from "@/lib/community-text";
import { toIstInput } from "@/lib/drip";
import { shrinkImage } from "@/lib/shrink-image";

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// The form inside the window. It is mounted fresh each time the window opens, so it always starts from
// the post being edited (or blank) with no syncing needed. `post` is null for a new post.
//   `channels` are the creator's channels a new post can go into; `defaultChannelId` is the one chosen to start with.
function PostForm({ onOpenChange, post, repostOf, creator, courses, channels, defaultChannelId }) {
  const router = useRouter();
  // A repost shows an earlier post inside it. Reposting a repost shows the original, never a repost within a repost.
  const embedded = post?.isRepost ? post.repost : repostOf ? (repostOf.isRepost ? repostOf.repost : repostOf) : null;
  const isRepost = Boolean(embedded);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef(null);
  const [body, setBody] = useState(post?.body ?? "");
  const [kept, setKept] = useState(post?.images ?? []); // pictures of an edited post that stay
  const [added, setAdded] = useState([]); // [{ file, preview }] new pictures
  const [preparing, setPreparing] = useState(false); // chosen pictures are being made smaller
  const [scheduling, setScheduling] = useState(Boolean(post?.scheduled));
  const [publishAt, setPublishAt] = useState(post?.scheduled ? toIstInput(post.publishAt) : "");
  const [errors, setErrors] = useState({});
  // Who sees the post. A repost has no choice: it is for the same people as the post inside it.
  const [audience, setAudience] = useState({ all: post?.audience?.all ?? true, ids: post?.audience?.courses.map((c) => c.id) ?? [] });
  const [picking, setPicking] = useState(false);
  // Where a new post goes: the main feed, or a channel (which then decides who sees it). A post never moves.
  const [channelId, setChannelId] = useState(post ? "" : (channels.some((c) => c.id === defaultChannelId) ? defaultChannelId : ""));
  const inChannel = post ? Boolean(post.channel) : Boolean(channelId);
  const audienceLabel = audience.all ? "Everyone" : audience.ids.length === 1 ? (courses.find((c) => c.id === audience.ids[0])?.title ?? "1 course") : `${audience.ids.length} courses`;

  // A live post keeps its time; only a new or still-waiting post can be scheduled.
  const canSchedule = !post || post.scheduled;
  const total = kept.length + added.length;

  // Large pictures are made smaller as they are chosen; the post cannot be sent until that is done.
  async function pick(e) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    const room = MAX_IMAGES - total;
    if (files.length > room) toast.error(`A post can have up to ${MAX_IMAGES} pictures.`);
    setPreparing(true);
    for (const chosen of files.slice(0, Math.max(0, room))) {
      try {
        const file = await shrinkImage(chosen);
        setAdded((x) => [...x, { file, preview: URL.createObjectURL(file) }]);
      } catch {
        toast.error(`Could not use ${chosen.name}. Try another picture.`);
      }
    }
    setPreparing(false);
  }

  function submit() {
    const fd = new FormData();
    fd.set("id", post?.id ?? "");
    fd.set("repostOfId", !post && repostOf ? repostOf.id : "");
    fd.set("channelId", !post && !repostOf ? channelId : "");
    fd.set("body", body);
    fd.set("publishAt", canSchedule && scheduling ? publishAt : "");
    fd.set("audience", audience.all ? "all" : "courses");
    fd.set("audienceCourseIds", JSON.stringify(audience.ids));
    fd.set("keepImageIds", JSON.stringify(kept.map((i) => i.id)));
    added.forEach((a, i) => fd.set(`image${i}`, a.file));
    startTransition(async () => {
      try {
        const res = await savePost(fd);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not save the post.");
          return;
        }
        toast.success(post ? "Post updated" : scheduling && publishAt ? "Post scheduled" : isRepost ? "Reposted" : "Post published");
        onOpenChange(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const label = preparing ? "Adding pictures…" : pending ? "Saving…" : post ? "Save changes" : scheduling && publishAt ? "Schedule post" : "Publish";
  const toolButton = "flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-800 transition hover:bg-slate-200/60 disabled:opacity-50";
  const left = POST_MAX - body.length;
  const pictures = [
    ...kept.map((img) => ({ key: img.id, url: img.url, remove: () => setKept((x) => x.filter((i) => i.id !== img.id)) })),
    ...added.map((a, i) => ({ key: a.preview, url: a.preview, remove: () => setAdded((x) => x.filter((_, j) => j !== i)) })),
  ];

  if (picking) {
    return (
      <AudiencePicker
        courses={courses}
        value={audience}
        onBack={() => setPicking(false)}
        onClose={() => onOpenChange(false)}
        onSave={(next) => {
          setAudience(next);
          setErrors((e) => ({ ...e, audience: undefined }));
          setPicking(false);
        }}
      />
    );
  }

  return (
    <>
      <div className="relative shrink-0 px-6 pb-3 pt-5 text-center">
        <DialogTitle className="text-xl font-semibold">{post ? "Edit post" : repostOf ? "Repost" : "Create new post"}</DialogTitle>
        <DialogDescription className="sr-only">Write a post for your students.</DialogDescription>
        <button type="button" onClick={() => onOpenChange(false)} disabled={pending} aria-label="Close" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200/60">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {/* The middle scrolls when the post gets long; the title above and the buttons below stay put. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
        <div className="flex items-center gap-3">
          <Avatar className="size-11">
            {creator.avatarUrl && <AvatarImage src={creator.avatarUrl} alt="" />}
            <AvatarFallback className="bg-brand-100 font-semibold text-brand-700">{initials(creator.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-tight">{creator.name}</p>
            {!isRepost && !post && channels.length > 0 && <ChannelPicker channels={channels} value={channelId} onChange={setChannelId} />}
            {post?.channel && (
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700">
                {post.channel.emoji || "💬"} {post.channel.name}
              </span>
            )}
            {!isRepost && !inChannel && (
              <button
                type="button"
                onClick={() => setPicking(true)}
                aria-label={`Who can see this post: ${audienceLabel}. Change`}
                className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700 transition hover:bg-slate-200/60"
              >
                {audience.all ? <Globe2 className="h-4 w-4 shrink-0" aria-hidden /> : <Users className="h-4 w-4 shrink-0" aria-hidden />}
                <span className="truncate">{audienceLabel}</span>
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
              </button>
            )}
          </div>
        </div>
        {errors.audience && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {errors.audience}
          </p>
        )}

        {/* No box around the text: it is just a page to write on. It grows as you type. */}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={POST_MAX}
          placeholder={isRepost ? "Add a caption (optional)" : "What do you want to share about?"}
          aria-label="Post text"
          aria-invalid={Boolean(errors.body)}
          autoFocus
          className="mt-4 block w-full resize-none border-0 bg-transparent p-0 text-lg leading-relaxed outline-none placeholder:text-slate-500"
          style={{ fieldSizing: "content", minHeight: "9rem" }}
        />
        {(errors.body || left < 300) && (
          <p role={errors.body ? "alert" : undefined} className={`mt-1 text-xs ${errors.body ? "text-destructive" : "text-muted-foreground"}`}>
            {errors.body ?? `${left} characters left`}
          </p>
        )}

        {embedded && <EmbeddedPost repost={embedded} />}

        {pictures.length > 0 && (
          <ul className={`mt-4 grid gap-2 ${pictures.length > 1 ? "grid-cols-2" : ""}`}>
            {pictures.map((p) => (
              <li key={p.key} className="relative overflow-hidden rounded-xl bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className={pictures.length > 1 ? "aspect-[4/3] w-full object-cover" : "max-h-[22rem] w-full object-contain"} />
                <button type="button" onClick={p.remove} aria-label="Remove picture" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700">
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {errors.images && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {errors.images}
          </p>
        )}

        {canSchedule && scheduling && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-sky-50 px-4 py-3">
            <Clock className="h-5 w-5 text-sky-700" aria-hidden />
            <label htmlFor="post-time" className="text-sm font-medium text-sky-900">
              Publish at (IST)
            </label>
            <input
              id="post-time"
              type="datetime-local"
              value={publishAt}
              onChange={(e) => setPublishAt(e.target.value)}
              aria-invalid={Boolean(errors.publishAt)}
              className="h-10 rounded-lg bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-sky-300 aria-invalid:ring-2 aria-invalid:ring-red-300"
            />
            <button type="button" onClick={() => (setScheduling(false), setPublishAt(""), setErrors((e) => ({ ...e, publishAt: undefined })))} className="text-sm font-medium text-sky-800 hover:underline">
              Post now instead
            </button>
            {errors.publishAt && (
              <p role="alert" className="w-full text-sm text-destructive">
                {errors.publishAt}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 px-6 py-4">
        {!isRepost && (
          <>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" onChange={pick} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={pending || preparing || total >= MAX_IMAGES} aria-label="Add pictures" title="Add pictures" className={toolButton}>
              <Camera className="h-5 w-5" aria-hidden />
            </button>
          </>
        )}
        {canSchedule && !scheduling && (
          <>
            {!isRepost && <span aria-hidden className="mx-2 h-8 w-px bg-slate-300" />}
            <button type="button" onClick={() => setScheduling(true)} className="inline-flex h-11 items-center gap-2 px-1 text-[15px] font-semibold text-sky-700 hover:underline">
              <Clock className="h-5 w-5" aria-hidden /> Schedule
            </button>
          </>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={pending || preparing || (!isRepost && !body.trim()) || (scheduling && canSchedule && !publishAt)}
          className="ml-auto h-11 rounded-xl bg-brand-600 px-7 text-base font-semibold text-white transition hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-400"
        >
          {label}
        </button>
      </div>
    </>
  );
}

// "Create new post" window (also used to edit a post, or to repost one with `repostOf`): text, up to four
// pictures (none on a repost), and an optional time to publish later. No border, just a soft shadow.
export function PostDialog({ open, onOpenChange, post, repostOf, creator, courses = [], channels = [], defaultChannelId = "" }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0"
        style={{ maxWidth: "34rem", minHeight: "min(33rem, 85vh)", maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}
      >
        <PostForm onOpenChange={onOpenChange} post={post} repostOf={repostOf} creator={creator} courses={courses} channels={channels} defaultChannelId={defaultChannelId} />
      </DialogContent>
    </Dialog>
  );
}
