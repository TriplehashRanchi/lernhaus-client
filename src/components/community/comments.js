"use client";

import { useEffect, useState } from "react";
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
// a grey bubble with the name in bold and a "…" menu (delete) beside it. Loaded when the thread opens.
//   onCount(n): tells the post card the new number of comments
export function CommentThread({ postId, commentsOff, onCount }) {
  const { user: me } = useAuth();
  const { canManage } = useCommunity();
  const [reporting, setReporting] = useState(null); // { kind, targetId } while the report window is open
  const [items, setItems] = useState(null); // null while loading the first page
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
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
      const res = await postComment(postId, text);
      if (!res?.ok) {
        setError(res?.error ?? "Could not post the comment.");
        return;
      }
      setText("");
      onCount?.(res.comments);
      // Show the new comment at the end of the list.
      const fresh = await listComments(postId, 0);
      if (fresh?.ok) {
        setItems(fresh.comments);
        setHasMore(fresh.hasMore);
      }
    } catch {
      setError("Network problem. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(c) {
    if (!(await askConfirm({ title: "Delete comment", message: "Are you sure you want to delete this comment?" }))) return;
    try {
      const res = await removeComment(c.id);
      if (!res?.ok) {
        toast.error(res?.error ?? "Could not delete the comment.");
        return;
      }
      setItems((x) => x.filter((i) => i.id !== c.id));
      onCount?.(res.comments);
    } catch {
      toast.error("Network problem. Please try again.");
    }
  }

  return (
    <div className="border-t border-border px-4 pb-4 pt-4 sm:px-5">
      {commentsOff ? (
        <p className="text-sm text-muted-foreground">Comments are turned off for this post.</p>
      ) : (
        <form onSubmit={send} className="flex items-center gap-3">
          <Face name={me?.name} url={me?.avatarUrl} />
          <input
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
            <li key={c.id} className="flex gap-3">
              <Face name={c.authorName} url={c.avatarUrl} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 max-w-[85%] rounded-2xl bg-slate-100 px-4 py-2.5">
                    <p className="flex flex-wrap items-center gap-x-2 text-[15px] font-semibold">
                      {c.authorName}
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
                            onClick={() => confirmBlock({ id: c.authorId, name: c.authorName }, () => setItems((x) => x.filter((i) => i.authorId !== c.authorId)))}
                          >
                            <Ban className="h-4 w-4" aria-hidden /> Block {c.authorName?.split(" ")[0] || "person"}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                <p className="mt-1 pl-2 text-xs font-semibold text-slate-500" suppressHydrationWarning>
                  {timeAgo(c.createdAt)}
                </p>
              </div>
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
