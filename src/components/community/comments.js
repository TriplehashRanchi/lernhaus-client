"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Flag, MoreHorizontal, SendHorizontal, Trash2 } from "lucide-react";
import { toast } from "@/components/toast";
import { listComments, postComment, removeComment } from "@/app/community/actions";
import { useAuth } from "@/components/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Linkify } from "@/components/community/linkify";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { COMMENT_MAX, timeAgo } from "@/lib/community-text";
import { askConfirm } from "@/components/confirm";
import { useCommunity } from "@/components/community/community-data";
import { ReportDialog, confirmBlock } from "@/components/moderation/report-dialog";

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function Face({ name, url, size = "size-9" }) {
  return (
    <Avatar className={`${size} shrink-0`}>
      {url && <AvatarImage src={url} alt="" />}
      <AvatarFallback className="bg-brand-100 text-xs font-semibold text-brand-700">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

// The comments under one post: the box to write one at the top, then the comments oldest first, each
// a grey bubble with the name in bold and a "…" menu (delete) beside it, its replies indented under it. Loaded
// when the thread opens.
//   onCount(n): tells the post card the new number of comments
export function CommentThread({ postId, commentsOff, onCount }) {
  const { user: me } = useAuth();
  const { canManage } = useCommunity();
  const [reporting, setReporting] = useState(null); // { kind, targetId } while the report window is open
  const [items, setItems] = useState(null); // null while loading the first page
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
  const input = useRef(null);
  const [hidden, setHidden] = useState([]); // ids of the comments whose replies are closed
  const [replyTo, setReplyTo] = useState(null); // { id, name } while a reply is being written
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    listComments(postId, 0)
      .then((res) => {
        if (!live) return;
        if (res?.ok) {
          setItems(res.comments);
          setHasMore(res.hasMore);
        } else {
          setItems([]);
          setError(res?.error ?? "Could not load the comments.");
        }
      })
      .catch(() => live && (setItems([]), setError("Could not load the comments.")));
    return () => {
      live = false;
    };
  }, [postId]);

  async function more() {
    setBusy(true);
    try {
      const res = await listComments(postId, items.length);
      if (res?.ok) {
        setItems((x) => [...x, ...res.comments]);
        setHasMore(res.hasMore);
      }
    } finally {
      setBusy(false);
    }
  }

  async function send(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await postComment(postId, text, replyTo?.id);
      if (!res?.ok) {
        setError(res?.error ?? "Could not post the comment.");
        return;
      }
      setText("");
      onCount?.(res.comments);
      // A thread that was closed opens again, to show the new reply.
      if (replyTo) setHidden((x) => x.filter((id) => id !== replyTo.thread));
      setReplyTo(null);
      // Read again as many pages as were on screen, so a reply shows under its comment wherever that is.
      let fresh = [];
      let next;
      do {
        next = await listComments(postId, fresh.length);
        if (!next?.ok) return;
        fresh = [...fresh, ...next.comments];
      } while (next.hasMore && fresh.length <= (items?.length ?? 0));
      setItems(fresh);
      setHasMore(next.hasMore);
    } catch {
      setError("Network problem. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  // The creator answers one comment: the box starts with that person's name.
  function reply(c, thread) {
    setReplyTo({ id: c.id, thread, name: c.authorName });
    setText(`@${c.authorName} `);
    input.current?.focus();
  }

  // Keeps the comments and replies that pass, at both levels.
  const keep = (list, ok) => list.filter(ok).map((i) => ({ ...i, replies: (i.replies ?? []).filter(ok) }));

  async function remove(c) {
    if (!(await askConfirm({ title: "Delete comment", message: "Are you sure you want to delete this comment?" }))) return;
    try {
      const res = await removeComment(c.id);
      if (!res?.ok) {
        toast.error(res?.error ?? "Could not delete the comment.");
        return;
      }
      setItems((x) => keep(x, (i) => i.id !== c.id));
      if (replyTo?.id === c.id) setReplyTo(null);
      onCount?.(res.comments);
    } catch {
      toast.error("Network problem. Please try again.");
    }
  }

  // One comment or reply.
  const row = (c, size, thread = c.id) => {
    // The creator reads their own comments as "You"; everyone else sees their name.
    const you = canManage && c.mine;
    return (
      <div className="flex gap-3">
        <Face name={c.authorName} url={c.avatarUrl} size={size} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="min-w-0 max-w-[85%] rounded-2xl bg-slate-100 px-4 py-2.5">
              <p className="flex flex-wrap items-center gap-x-2 text-[15px] font-semibold">
                {you ? "You" : c.authorName}
                {c.byCreator && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{c.byTeam ? "Team" : "Creator"}</span>}
              </p>
              <p className="whitespace-pre-wrap break-words text-[15px]">
                <Linkify text={c.body} />
              </p>
            </div>
            {(c.canDelete || (!canManage && !c.mine)) && (
              <DropdownMenu>
                <DropdownMenuTrigger aria-label="Comment options" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 outline-none transition hover:bg-slate-100/70 focus-visible:ring-3 focus-visible:ring-ring/50">
                  <MoreHorizontal className="h-5 w-5" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48 p-1.5">
                  {c.canDelete && (
                    <DropdownMenuItem variant="destructive" className="gap-3 rounded-lg px-3 py-2 text-[15px]" onClick={() => remove(c)}>
                      <Trash2 className="h-4 w-4" aria-hidden /> Delete
                    </DropdownMenuItem>
                  )}
                  {!canManage && !c.mine && (
                    <DropdownMenuItem className="gap-3 rounded-lg px-3 py-2 text-[15px]" onClick={() => setReporting({ kind: "COMMENT", targetId: c.id })}>
                      <Flag className="h-4 w-4" aria-hidden /> Report comment
                    </DropdownMenuItem>
                  )}
                  {!canManage && !c.mine && !c.byCreator && (
                    <DropdownMenuItem
                      variant="destructive"
                      className="gap-3 rounded-lg px-3 py-2 text-[15px]"
                      onClick={() => confirmBlock({ id: c.authorId, name: c.authorName }, () => setItems((x) => keep(x, (i) => i.authorId !== c.authorId)))}
                    >
                      <Ban className="h-4 w-4" aria-hidden /> Block {c.authorName?.split(" ")[0] || "person"}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <div className="mt-1 flex items-center gap-3 pl-2 text-xs font-semibold text-slate-500">
            <span suppressHydrationWarning>{timeAgo(c.createdAt)}</span>
            {canManage && !commentsOff && (
              <button type="button" onClick={() => reply(c, thread)} className="py-1 font-semibold text-slate-700 hover:text-brand-600">
                Reply
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="border-t border-border px-4 pb-4 pt-4 sm:px-5">
      {commentsOff ? (
        <p className="text-sm text-muted-foreground">Comments are turned off for this post.</p>
      ) : (
        <>
          {replyTo && (
            <p className="mb-2 flex items-center justify-between gap-3 pl-12 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">Replying to {replyTo.name}</span>
              <button
                type="button"
                onClick={() => {
                  setReplyTo(null);
                  setText("");
                }}
                className="shrink-0 py-1 font-semibold text-slate-700 hover:text-brand-600"
              >
                Cancel
              </button>
            </p>
          )}
          <form onSubmit={send} className="flex items-center gap-3">
          <Face name={me?.name} url={me?.avatarUrl} />
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={COMMENT_MAX}
            placeholder="Add a comment…"
            aria-label="Add a comment"
            className="h-11 min-w-0 flex-1 rounded-full border-0 bg-slate-100 px-5 text-base outline-none placeholder:text-slate-500 focus:bg-slate-200/70"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            aria-label="Send comment"
            title="Send"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100/70 enabled:text-slate-700 disabled:opacity-40"
          >
            <SendHorizontal className="h-6 w-6" aria-hidden />
          </button>
          </form>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {items === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading comments…</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {items.map((c) => (
            <li key={c.id}>
              {row(c)}
              {c.replies?.length > 0 && (
                <div className="pl-12">
                  {!hidden.includes(c.id) && (
                    <ul className="mt-3 space-y-3" aria-label={`Replies to ${c.authorName}`}>
                      {c.replies.map((r) => (
                        <li key={r.id}>{row(r, "size-7", c.id)}</li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => setHidden((x) => (x.includes(c.id) ? x.filter((id) => id !== c.id) : [...x, c.id]))}
                    aria-expanded={!hidden.includes(c.id)}
                    className="mt-1 flex items-center gap-2 py-1 pl-2 text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    <span aria-hidden className="h-px w-6 bg-slate-300" />
                    {hidden.includes(c.id) ? `View ${c.replies.length === 1 ? "1 reply" : `${c.replies.length} replies`}` : "Hide replies"}
                  </button>
                </div>
              )}
            </li>
          ))}
          {items.length === 0 && !error && <li className="text-sm text-muted-foreground">No comments yet. Be the first to comment.</li>}
        </ul>
      )}
      <ReportDialog target={reporting} onClose={() => setReporting(null)} />
      {hasMore && (
        <button type="button" onClick={more} disabled={busy} className="mt-3 text-sm font-semibold text-brand-600 hover:underline disabled:opacity-50">
          Show more comments
        </button>
      )}
    </div>
  );
}
