"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { MessagesSquare, Triangle } from "lucide-react";
import { deleteQuestion, deleteReply, loadQuestions, openQuestion, postQuestion, postReply } from "@/app/qna/actions";
import { askConfirm } from "@/components/confirm";
import { RichTextEditor } from "@/components/rich-text-editor";
import { AnsweredBadge, CreatorBadge, Loading, Message, Pager, Person, UploadSquare, useAttachment } from "@/components/qna/shared";
import { toast } from "@/components/toast";
import { Spinner } from "@/components/ui/spinner";
import { QUESTION_TITLE_MAX, qnaDate } from "@/lib/qna-text";

// The QnA tab under a lesson: the list of questions, the form to ask one, and one question with its
// replies.

const NETWORK = "Network problem. Please try again.";
const dark = "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 text-base font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50";
const box = "rounded-2xl bg-white p-5";
const editor = { underline: false, headings: false, minHeight: "min-h-24" };

// Asks, then removes. Returns true when it is gone.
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

// The way back to the list, above a question and above the form.
function BackToList({ onClick, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex items-center gap-2 text-base font-semibold hover:underline disabled:opacity-50">
      <Triangle className="h-3 w-3 -rotate-90 fill-current" aria-hidden /> Back to All Questions
    </button>
  );
}

function AskForm({ lessonId, onAsked, onCancel }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();
  const picture = useAttachment();

  function submit(e) {
    e.preventDefault();
    setError(null);
    const data = new FormData();
    data.set("lessonId", lessonId);
    data.set("title", title);
    data.set("body", body);
    if (picture.file) data.set("image", picture.file);
    startTransition(async () => {
      const res = await postQuestion(data).catch(() => ({ error: NETWORK }));
      if (!res?.ok) {
        setError(res ?? { error: NETWORK });
        return;
      }
      toast.success("Question posted");
      onAsked();
    });
  }

  return (
    <div className="space-y-4">
      <BackToList onClick={onCancel} disabled={pending} />
      <form onSubmit={submit} aria-label="Ask a question" className={`${box} space-y-6`}>
        <div className="space-y-2">
          <label htmlFor="question-title" className="block text-base font-semibold">
            Title or Summary
          </label>
          <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-4 focus-within:border-slate-900">
            <input id="question-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={QUESTION_TITLE_MAX} placeholder="Type your title" autoFocus aria-invalid={error?.field === "title"} className="h-13 min-w-0 flex-1 bg-transparent text-base outline-none" />
            <span className="shrink-0 text-sm text-slate-500">
              {title.length} / {QUESTION_TITLE_MAX}
            </span>
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-base font-semibold">Description</p>
          <RichTextEditor {...editor} label="Description" value={body} onChange={setBody} placeholder="Add a description" invalid={error?.field === "body"} />
        </div>
        <div className="space-y-2">
          <p className="text-base font-semibold">
            Attachment <span className="text-sm font-normal text-slate-500">(optional, one picture)</span>
          </p>
          <UploadSquare picture={picture} />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error.error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} disabled={pending} className="h-11 rounded-lg px-5 text-base font-semibold hover:bg-slate-100/70">
            Cancel
          </button>
          <button type="submit" disabled={pending || picture.preparing || !title.trim()} className={dark}>
            {pending && <Spinner size={18} className="text-current" />}
            Submit
          </button>
        </div>
      </form>
    </div>
  );
}

function ReplyForm({ questionId, onReplied }) {
  const [body, setBody] = useState("");
  const [round, setRound] = useState(0); // a new editor after each reply
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const picture = useAttachment();

  function publish() {
    setError("");
    const data = new FormData();
    data.set("questionId", questionId);
    data.set("body", body);
    if (picture.file) data.set("image", picture.file);
    startTransition(async () => {
      const res = await postReply(data).catch(() => ({ error: NETWORK }));
      if (!res?.ok) {
        setError(res?.error ?? NETWORK);
        return;
      }
      toast.success("Reply posted");
      setBody("");
      setRound((n) => n + 1);
      picture.clear();
      onReplied();
    });
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1 space-y-3">
        <RichTextEditor key={round} {...editor} label="Your reply" value="" onChange={setBody} placeholder="Add a reply" />
        <UploadSquare picture={picture} />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <button type="button" onClick={publish} disabled={pending || picture.preparing || (!body && !picture.file)} className={dark}>
        {pending && <Spinner size={18} className="text-current" />}
        Publish
      </button>
    </div>
  );
}

function Detail({ questionId, onBack }) {
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    const res = await openQuestion(questionId).catch(() => ({ error: NETWORK }));
    setData(res);
  }, [questionId]);

  useEffect(() => {
    let live = true;
    openQuestion(questionId)
      .catch(() => ({ error: NETWORK }))
      .then((res) => live && setData(res));
    return () => {
      live = false;
    };
  }, [questionId]);

  const back = <BackToList onClick={onBack} />;
  if (!data?.ok) {
    return (
      <div className="space-y-4">
        {back}
        {data ? <p className="text-sm text-destructive">{data.error}</p> : <Loading />}
      </div>
    );
  }
  const { question, replies } = data;

  return (
    <div className="space-y-5">
      {back}
      <article className={`${box} flex gap-4`}>
        <Person author={question.author} />
        <div className="min-w-0 flex-1">
          <h3 className="[overflow-wrap:anywhere] text-lg font-semibold">{question.title}</h3>
          <Message html={question.body} imageUrl={question.imageUrl} />
          <p className="mt-4 flex flex-wrap items-center gap-x-2 text-sm">
            <span className="font-semibold">{question.author.name}</span>
            <span aria-hidden>•</span>
            <span className="text-sky-600">{qnaDate(question.createdAt)}</span>
            {question.canRemove && (
              <>
                <span aria-hidden>|</span>
                <button type="button" onClick={async () => (await remove("question", () => deleteQuestion(question.id))) && onBack()} className="text-red-600 hover:underline">
                  Remove
                </button>
              </>
            )}
          </p>
        </div>
      </article>

      <p className="text-base text-slate-500">
        {replies.length} {replies.length === 1 ? "reply" : "replies"}
      </p>
      {replies.map((r) => (
        <article key={r.id} className={`${box} flex gap-4`}>
          <Person author={r.author} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold">{r.author.name}</span>
              {r.fromCreator && <CreatorBadge team={r.author.isTeam} />}
            </p>
            <p className="mt-1 text-sm text-slate-500">{qnaDate(r.createdAt)}</p>
            <Message html={r.body} imageUrl={r.imageUrl} />
            {r.canRemove && (
              <button type="button" onClick={async () => (await remove("reply", () => deleteReply(r.id))) && load()} className="mt-3 text-sm text-red-600 hover:underline">
                Remove
              </button>
            )}
          </div>
        </article>
      ))}
      {data.canReply && <ReplyForm questionId={question.id} onReplied={load} />}
    </div>
  );
}

export function LessonQnA({ lessonId }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState(null); // the question being read
  const [version, setVersion] = useState(0); // bumped to read the list again
  const reload = () => setVersion((n) => n + 1);

  useEffect(() => {
    if (open) return;
    let live = true;
    loadQuestions(lessonId, page)
      .catch(() => ({ error: NETWORK }))
      .then((res) => live && setData(res));
    return () => {
      live = false;
    };
  }, [lessonId, page, version, open]);

  if (open) return <Detail questionId={open} onBack={() => setOpen(null)} />;

  if (asking) {
    return (
      <AskForm
        lessonId={lessonId}
        onCancel={() => setAsking(false)}
        onAsked={() => {
          setAsking(false);
          setPage(1);
          reload();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => setAsking(true)} className="h-12 w-full rounded-lg bg-brand-600 text-base font-semibold text-white transition hover:bg-brand-700">
        Ask a Question
      </button>

      {!data && <Loading />}
      {data?.error && <p className="text-center text-sm text-destructive">{data.error}</p>}
      {data?.ok && data.questions.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No questions on this chapter yet. Ask the first one.</p>}
      {data?.ok &&
        data.questions.map((q) => (
          <article key={q.id} className={`${box} relative flex gap-4`}>
            <Person author={q.author} />
            <div className="min-w-0 flex-1">
              <h3 className="[overflow-wrap:anywhere] text-lg font-semibold">
                {/* The whole card opens the question; Remove sits above this layer. */}
                <button type="button" onClick={() => setOpen(q.id)} className="max-w-full text-left outline-none [overflow-wrap:anywhere] after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                  {q.title}
                </button>
              </h3>
              {q.excerpt && <p className="mt-2 [overflow-wrap:anywhere] text-[15px] text-slate-700">{q.excerpt}</p>}
              <p className="mt-5 flex flex-wrap items-center gap-x-2 text-sm">
                <span className="font-semibold">{q.author.name}</span>
                <span aria-hidden>•</span>
                <span className="text-sky-600">{qnaDate(q.createdAt)}</span>
                {q.canRemove && (
                  <>
                    <span aria-hidden>|</span>
                    <button type="button" onClick={async () => (await remove("question", () => deleteQuestion(q.id))) && reload()} className="relative z-10 text-red-600 hover:underline">
                      Remove
                    </button>
                  </>
                )}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end justify-between gap-3">
              <span className="flex flex-col items-center gap-1 self-center text-slate-600">
                <MessagesSquare className="h-9 w-9" strokeWidth={1.4} aria-hidden />
                <span className="text-sm">
                  {q.replies}
                  <span className="sr-only"> replies</span>
                </span>
              </span>
              {q.answered && <AnsweredBadge />}
            </div>
          </article>
        ))}
      {data?.ok && <Pager page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
