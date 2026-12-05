"use client";

import { useEffect, useState, useTransition } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Camera, ChevronRight, SendHorizontal, X } from "lucide-react";
import { deleteQuestion, deleteReply, loadCourseQuestions, openQuestion, postReply } from "@/app/qna/actions";
import { askConfirm, confirmIsOpen } from "@/components/confirm";
import { AnsweredBadge, Chosen, CreatorBadge, Loading, Message, Pager, Person, PictureButton, useAttachment } from "@/components/qna/shared";
import { toast } from "@/components/toast";
import { Spinner } from "@/components/ui/spinner";
import { th } from "@/components/affiliates/shared";
import { formatDateTime } from "@/lib/dates";
import { qnaDate } from "@/lib/qna-text";
import { cn } from "@/lib/utils";

// The creator's QnA tab in the course editor: a table of every question, and a side panel to read
// one and reply.

const NETWORK = "Network problem. Please try again.";
const FILTERS = [
  { id: "all", label: "All" },
  { id: "unanswered", label: "Unanswered" },
];

async function remove(kind, action) {
  if (!(await askConfirm({ title: `Remove ${kind}`, message: `Are you sure you want to remove this ${kind}?`, action: "Remove" }))) return false;
  const res = await action().catch(() => ({ error: NETWORK }));
  if (!res?.ok) {
    toast.error(res?.error ?? NETWORK);
    return false;
  }
  toast.success(`${kind === "reply" ? "Reply" : "Question"} removed`);
  return true;
}

// The box at the bottom of the panel: type, add a picture, send.
function Composer({ questionId, creator, onSent }) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const picture = useAttachment();
  const ready = (text.trim() || picture.file) && !pending && !picture.preparing;

  function send(e) {
    e.preventDefault();
    if (!ready) return;
    const data = new FormData();
    data.set("questionId", questionId);
    data.set("text", text);
    if (picture.file) data.set("image", picture.file);
    startTransition(async () => {
      const res = await postReply(data).catch(() => ({ error: NETWORK }));
      if (!res?.ok) {
        toast.error(res?.error ?? NETWORK);
        return;
      }
      toast.success("Reply posted");
      setText("");
      picture.clear();
      onSent();
    });
  }

  return (
    <form onSubmit={send} className="shrink-0 space-y-3 border-t border-slate-200 px-6 py-4">
      {picture.preview && <Chosen picture={picture} className="ml-13 h-20 w-20" />}
      <div className="flex items-end gap-3">
        <Person author={creator} />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          // Enter sends; Shift + Enter starts a new line.
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && send(e)}
          placeholder="Add a comment…"
          aria-label="Your reply"
          rows={1}
          className="max-h-40 min-h-11 flex-1 resize-none rounded-3xl bg-slate-100 px-5 py-2.5 text-base outline-none focus:ring-2 focus:ring-brand-500"
          style={{ fieldSizing: "content" }}
        />
        <PictureButton picture={picture} aria-label="Add a picture" title="Add a picture" className="flex h-11 w-11 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100/70">
          <Camera className="h-6 w-6" aria-hidden />
        </PictureButton>
        <button type="submit" disabled={!ready} aria-label="Send reply" title="Send" className="flex h-11 w-11 items-center justify-center rounded-full text-brand-600 hover:bg-muted disabled:text-slate-400">
          {pending ? <Spinner size={20} /> : <SendHorizontal className="h-6 w-6" aria-hidden />}
        </button>
      </div>
    </form>
  );
}

function Thread({ questionId, onChanged, onGone }) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);
  const refresh = () => {
    setVersion((n) => n + 1);
    onChanged();
  };

  useEffect(() => {
    let live = true;
    openQuestion(questionId)
      .catch(() => ({ error: NETWORK }))
      .then((res) => live && setData(res));
    return () => {
      live = false;
    };
  }, [questionId, version]);

  if (!data?.ok) return <div className="flex-1 px-6 py-8">{data ? <p className="text-sm text-destructive">{data.error}</p> : <Loading />}</div>;
  const { question, replies } = data;

  const entry = (row, extra, onRemove) => (
    <article className="rounded-2xl border border-slate-200 p-5">
      <div className="flex items-center gap-3">
        <Person author={row.author} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {row.author.name}
            {extra}
          </p>
          <p className="text-sm text-slate-500">{qnaDate(row.createdAt)}</p>
        </div>
        <button type="button" onClick={onRemove} className="shrink-0 text-sm text-red-600 hover:underline">
          Remove
        </button>
      </div>
      {row.title && <h3 className="mt-4 [overflow-wrap:anywhere] text-base font-semibold">{row.title}</h3>}
      <Message html={row.body} imageUrl={row.imageUrl} />
    </article>
  );

  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-6">
        <p className="flex flex-wrap items-center gap-2 text-base text-slate-500">
          {data.section} <ChevronRight className="h-4 w-4" aria-hidden /> <span className="font-medium text-slate-900">{data.chapter}</span>
        </p>
        {entry(question, null, async () => (await remove("question", () => deleteQuestion(question.id))) && onGone())}
        <p className="text-base text-slate-500">
          {replies.length} {replies.length === 1 ? "reply" : "replies"}
        </p>
        {replies.map((r) => (
          <div key={r.id}>{entry(r, r.fromCreator && <CreatorBadge team={r.author.isTeam} />, async () => (await remove("reply", () => deleteReply(r.id))) && refresh())}</div>
        ))}
      </div>
      <Composer questionId={question.id} creator={data.me ?? { name: "You" }} onSent={refresh} />
    </>
  );
}

// Slides in from the right. The confirm window sits on top of it, so clicks and Escape meant for
// that window must not close the panel.
function Panel({ questionId, onClose, onChanged }) {
  return (
    <Dialog.Root open={Boolean(questionId)} onOpenChange={(open) => !open && !confirmIsOpen() && onClose()} disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Backdrop onClick={onClose} className="fixed inset-0 z-50 bg-black/45 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-background text-sm outline-none duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right sm:w-[52vw] sm:min-w-[32rem]">
          <div className="shrink-0 px-6 pb-4 pt-5">
            <Dialog.Close aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-slate-900 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50">
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
            <Dialog.Title className="sr-only">Question and replies</Dialog.Title>
          </div>
          {questionId && (
            <Thread
              key={questionId}
              questionId={questionId}
              onChanged={onChanged}
              onGone={() => {
                onClose();
                onChanged();
              }}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function CourseQuestions({ courseId, onUnanswered }) {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((n) => n + 1);

  useEffect(() => {
    let live = true;
    loadCourseQuestions(courseId, { filter, page })
      .catch(() => ({ error: NETWORK }))
      .then((res) => {
        if (!live) return;
        setData(res);
        if (res?.ok) onUnanswered(res.unanswered);
      });
    return () => {
      live = false;
    };
  }, [courseId, filter, page, version, onUnanswered]);

  return (
    <section aria-label="Questions" className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-6 py-5">
        <div>
          <h2 className="text-xl font-semibold">QnAs</h2>
          <p className="mt-1 text-sm text-muted-foreground">List of all the questions on your course</p>
        </div>
        <div role="group" aria-label="Show" className="flex gap-1 rounded-lg bg-muted p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              className={cn("rounded-md px-3 py-1.5 text-sm font-semibold", filter === f.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {f.label}
              {f.id === "unanswered" && data?.ok ? ` (${data.unanswered})` : ""}
            </button>
          ))}
        </div>
      </div>

      {!data && <Loading />}
      {data?.error && <p className="px-6 py-14 text-center text-sm text-destructive">{data.error}</p>}
      {data?.ok && data.rows.length === 0 && (
        <p className="px-6 py-14 text-center text-sm text-muted-foreground">{filter === "unanswered" ? "Nothing waiting for your reply." : "No questions yet. Students can ask from any chapter."}</p>
      )}
      {data?.ok && data.rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-base">
                <th scope="col" className="px-6 py-4 font-semibold">Question</th>
                <th scope="col" className={th}>User</th>
                <th scope="col" className={th}>Chapter</th>
                <th scope="col" className={th}>Created at</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={`${th} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((q) => (
                <tr key={q.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="max-w-64 px-6 py-4">
                    <p className="line-clamp-2 [overflow-wrap:anywhere]">{q.title}</p>
                  </td>
                  <td className="px-4 py-4">
                    <span className="flex items-center gap-3">
                      <Person author={q.author} className="size-9" />
                      <span>{q.author.name}</span>
                    </span>
                  </td>
                  <td className="max-w-64 px-4 py-4">
                    <p className="line-clamp-2 [overflow-wrap:anywhere]">{q.chapter}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">{formatDateTime(q.createdAt)}</td>
                  <td className="px-4 py-4">
                    {q.answered ? <AnsweredBadge /> : <span className="inline-block whitespace-nowrap rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">Unanswered</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right">
                    <button type="button" onClick={() => setOpen(q.id)} className="font-semibold text-brand-600 hover:underline">
                      View replies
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
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </div>
      )}
      <Panel questionId={open} onClose={() => setOpen(null)} onChanged={reload} />
    </section>
  );
}
