"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronRight, MessageSquareDot, Search, X } from "lucide-react";
import { deleteComment, loadCourseComments, openComment, setCommentsUnread } from "@/app/comments/actions";
import { th } from "@/components/affiliates/shared";
import { CommentBox, NETWORK, ago } from "@/components/comments/shared";
import { askConfirm, confirmIsOpen } from "@/components/confirm";
import { CreatorBadge, Loading, Pager, Person } from "@/components/qna/shared";
import { toast } from "@/components/toast";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

// The creator's Comments tab in the course editor: every comment on the course, and a side panel to read
// a thread and reply.

const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "read", label: "Read" },
];
const outline = "inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent";

function Thread({ commentId, onChanged, onClose, onMarkUnread }) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    openComment(commentId)
      .catch(() => ({ error: NETWORK }))
      .then((res) => {
        if (!live) return;
        setData(res);
        if (res?.ok) onChanged(); // it is now read
      });
    return () => {
      live = false;
    };
  }, [commentId, version, onChanged]);

  if (!data?.ok) return <div className="flex-1 px-6 py-8">{data ? <p className="text-sm text-destructive">{data.error}</p> : <Loading />}</div>;

  async function remove(id) {
    if (!(await askConfirm({ title: "Remove comment", message: "Are you sure you want to remove this comment?", action: "Remove" }))) return;
    const res = await deleteComment(id).catch(() => ({ error: NETWORK }));
    if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
    toast.success("Comment removed");
    if (id === data.comment.id) {
      onChanged();
      onClose();
    } else setVersion((n) => n + 1);
  }

  const entry = (row) => (
    <article key={row.id} className="rounded-2xl bg-white p-5">
      <div className="flex items-center gap-3">
        <Person author={row.author} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {row.author.name}
            {row.fromCreator && <CreatorBadge team={row.author.isTeam} />}
          </p>
          <p className="text-sm text-slate-500">{ago(row.createdAt)}</p>
        </div>
        <button type="button" onClick={() => remove(row.id)} className="shrink-0 text-sm text-red-600 hover:underline">
          Remove
        </button>
      </div>
      <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] text-slate-800">{row.body}</p>
    </article>
  );

  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-surface px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex flex-wrap items-center gap-2 text-base text-slate-500">
            {data.section} <ChevronRight className="h-4 w-4" aria-hidden /> <span className="font-medium text-slate-900">{data.chapter}</span>
          </p>
          <button type="button" onClick={onMarkUnread} className={cn(outline, "bg-background")}>
            <MessageSquareDot className="h-4 w-4" aria-hidden /> Mark as unread
          </button>
        </div>
        {entry(data.comment)}
        <p className="text-base text-slate-500">
          {data.replies.length} {data.replies.length === 1 ? "reply" : "replies"}
        </p>
        {data.replies.map(entry)}
      </div>
      <div className="shrink-0 border-t border-slate-200 px-6 py-4">
        <CommentBox
          me={data.me}
          lessonId={data.lessonId}
          parentId={data.comment.id}
          placeholder="Write a reply…"
          onSent={() => setVersion((n) => n + 1)}
        />
      </div>
    </>
  );
}

// Slides in from the right. The confirm window sits on top of it, so clicks and Escape meant for
// that window must not close the panel.
function Panel({ commentId, onClose, onChanged, onMarkUnread }) {
  return (
    <Dialog.Root open={Boolean(commentId)} onOpenChange={(open) => !open && !confirmIsOpen() && onClose()} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Backdrop onClick={onClose} className="fixed inset-0 z-50 bg-black/45 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-background text-sm outline-none duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right sm:w-[40vw] sm:min-w-[30rem]">
          <div className="flex shrink-0 items-center gap-4 border-b border-slate-200 px-6 py-4">
            <Dialog.Close aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-slate-900 outline-none transition hover:bg-slate-300/60 focus-visible:ring-3 focus-visible:ring-ring/50">
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
            <Dialog.Title className="text-lg font-semibold">Comment</Dialog.Title>
          </div>
          {commentId && <Thread key={commentId} commentId={commentId} onChanged={onChanged} onClose={onClose} onMarkUnread={onMarkUnread} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function CourseComments({ courseId, onUnread }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [open, setOpen] = useState(null);
  const [version, setVersion] = useState(0);
  // The same function on every render, so the open panel does not reload because of it.
  const [reload] = useState(() => () => setVersion((n) => n + 1));

  useEffect(() => {
    let live = true;
    // A short wait, so typing in the search box does not ask on every letter.
    const timer = setTimeout(() => {
      loadCourseComments(courseId, { filter, search, from, to, page })
        .catch(() => ({ error: NETWORK }))
        .then((res) => {
          if (!live) return;
          setData(res);
          if (res?.ok) onUnread(res.unread);
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [courseId, filter, search, from, to, page, version, onUnread]);

  // Any change to what is listed goes back to page 1 and clears the ticks.
  const change = (set) => (value) => {
    set(value);
    setPage(1);
    setPicked([]);
  };

  async function mark(ids, unread) {
    const res = await setCommentsUnread(courseId, ids, unread).catch(() => ({ error: NETWORK }));
    if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
    toast.success(unread ? "Marked as unread" : "Marked as read");
    setPicked([]);
    reload();
  }

  const rows = data?.ok ? data.rows : [];
  const ticked = picked.filter((id) => rows.some((r) => r.id === id));
  const all = rows.length > 0 && ticked.length === rows.length;
  const searching = filter !== "all" || search || from || to;
  const field = "h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring";

  return (
    <section aria-label="Comments" className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="space-y-4 border-b border-border px-6 py-5">
        <div>
          <h2 className="text-xl font-semibold">Comments</h2>
          <p className="mt-1 text-sm text-muted-foreground">List of all the comments on your course</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" aria-hidden />
            <input type="search" value={search} onChange={(e) => change(setSearch)(e.target.value)} placeholder="Search by user name, email or phone" aria-label="Search comments by user" className={cn(field, "w-full pl-10")} />
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            From <input type="date" value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} className={field} />
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            To <input type="date" value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} className={field} />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Show" className="flex gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => change(setFilter)(f.id)}
                className={cn("h-10 rounded-full border px-5 text-sm font-semibold", filter === f.id ? "border-brand-600 bg-brand-50 text-brand-700" : "border-border hover:bg-muted")}
              >
                {f.label}
                {f.id === "unread" && data?.ok ? ` (${data.unread})` : ""}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={ticked.length === 0} onClick={() => mark(ticked, false)} className={outline}>
              Mark as read
            </button>
            <button type="button" disabled={ticked.length === 0} onClick={() => mark(ticked, true)} className={outline}>
              Mark as unread
            </button>
          </div>
        </div>
      </div>

      {!data && <Loading />}
      {data?.error && <p className="px-6 py-14 text-center text-sm text-destructive">{data.error}</p>}
      {data?.ok && rows.length === 0 && (
        <p className="px-6 py-14 text-center text-sm text-muted-foreground">{searching ? "No comments match." : "No comments yet. Students can comment under any chapter."}</p>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-base">
                <th scope="col" className="w-12 py-4 pl-6">
                  <input type="checkbox" checked={all} onChange={() => setPicked(all ? [] : rows.map((r) => r.id))} aria-label="Select all comments" className="size-4 accent-brand-600" />
                </th>
                <th scope="col" className="px-4 py-4 font-semibold">Comment</th>
                <th scope="col" className={th}>User</th>
                <th scope="col" className={th}>Chapter</th>
                <th scope="col" className={th}>Created at</th>
                <th scope="col" className={`${th} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={cn("border-b border-border last:border-0 hover:bg-muted/40", c.unread && "font-semibold")}>
                  <td className="py-4 pl-6">
                    <input
                      type="checkbox"
                      checked={ticked.includes(c.id)}
                      onChange={() => setPicked(ticked.includes(c.id) ? ticked.filter((id) => id !== c.id) : [...ticked, c.id])}
                      aria-label={`Select the comment by ${c.author.name}`}
                      className="size-4 accent-brand-600"
                    />
                  </td>
                  <td className="max-w-72 px-4 py-4">
                    <p className="line-clamp-2 [overflow-wrap:anywhere]">
                      {c.unread && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-primary align-middle"><span className="sr-only">Unread</span></span>}
                      {c.body}
                    </p>
                    {c.replies > 0 && <p className="mt-0.5 text-xs font-normal text-muted-foreground">{c.replies} {c.replies === 1 ? "reply" : "replies"}</p>}
                  </td>
                  <td className="px-4 py-4">
                    <span className="flex items-center gap-3">
                      <Person author={c.author} className="size-9" />
                      <span>{c.author.name}</span>
                    </span>
                  </td>
                  <td className="max-w-56 px-4 py-4">
                    <p className="line-clamp-2 [overflow-wrap:anywhere]">{c.chapter}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">{formatDateTime(c.createdAt)}</td>
                  <td className="px-4 py-4 text-right">
                    <button type="button" onClick={() => setOpen(c.id)} className="font-semibold text-brand-600 hover:underline">
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.ok && data.pages > 1 && (
        <div className="border-t border-border px-6 py-4">
          <Pager
            page={data.page}
            pages={data.pages}
            onPage={(p) => {
              setPage(p);
              setPicked([]);
            }}
          />
        </div>
      )}
      <Panel
        commentId={open}
        onClose={() => setOpen(null)}
        onChanged={reload}
        onMarkUnread={() => {
          const id = open;
          setOpen(null);
          mark([id], true);
        }}
      />
    </section>
  );
}
