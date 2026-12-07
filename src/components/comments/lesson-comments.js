"use client";

import { useEffect, useState } from "react";
import { CornerDownRight, Trash2 } from "lucide-react";
import { deleteComment, loadComments } from "@/app/comments/actions";
import { CommentBox, NETWORK, ago } from "@/components/comments/shared";
import { askConfirm } from "@/components/confirm";
import { CreatorBadge, Loading, Person } from "@/components/qna/shared";
import { toast } from "@/components/toast";

// The comments under a lesson.

function Entry({ row, onRemove }) {
  return (
    <article className="flex gap-3 rounded-2xl bg-white p-4">
      <Person author={row.author} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-slate-900">{row.author.name}</span>
          {row.fromCreator && <CreatorBadge team={row.author.isTeam} />}
          <span className="text-slate-500">• {ago(row.createdAt)}</span>
        </p>
        <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] text-slate-800">{row.body}</p>
      </div>
      {row.canRemove && (
        <button type="button" onClick={onRemove} aria-label="Remove comment" title="Remove" className="h-8 w-8 shrink-0 rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600">
          <Trash2 className="mx-auto h-4 w-4" aria-hidden />
        </button>
      )}
    </article>
  );
}

function Thread({ comment, me, lessonId, onChanged }) {
  const [shown, setShown] = useState(false);
  const [replying, setReplying] = useState(false);
  const count = comment.replies.length;

  async function remove(id) {
    if (!(await askConfirm({ title: "Remove comment", message: "Are you sure you want to remove this comment?", action: "Remove" }))) return;
    const res = await deleteComment(id).catch(() => ({ error: NETWORK }));
    if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
    onChanged();
  }

  return (
    <li>
      <Entry row={comment} onRemove={() => remove(comment.id)} />
      <div className="mt-2 flex items-center gap-4 px-2 text-sm font-semibold text-slate-600">
        <button type="button" onClick={() => setReplying(!replying)} aria-expanded={replying} className="hover:text-slate-900">
          Reply
        </button>
        {count > 0 && (
          <button type="button" onClick={() => setShown(!shown)} aria-expanded={shown} className="flex items-center gap-1.5 hover:text-slate-900">
            <CornerDownRight className="h-4 w-4" aria-hidden />
            {shown ? "Hide" : "View"} {count} {count === 1 ? "reply" : "replies"}
          </button>
        )}
      </div>
      {(shown || replying) && (
        <div className="ml-6 mt-3 space-y-3 sm:ml-12">
          {shown && comment.replies.map((r) => <Entry key={r.id} row={r} onRemove={() => remove(r.id)} />)}
          {replying && (
            <CommentBox
              me={me}
              lessonId={lessonId}
              parentId={comment.id}
              placeholder="Write a reply…"
              autoFocus
              onSent={() => {
                setReplying(false);
                setShown(true);
                onChanged();
              }}
            />
          )}
        </div>
      )}
    </li>
  );
}

export function LessonComments({ lessonId }) {
  const [data, setData] = useState(null);
  const [take, setTake] = useState(20);
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((n) => n + 1);

  useEffect(() => {
    let live = true;
    loadComments(lessonId, take)
      .catch(() => ({ error: NETWORK }))
      .then((res) => live && setData(res));
    return () => {
      live = false;
    };
  }, [lessonId, take, version]);

  return (
    <section aria-labelledby="comments-heading" className="mt-8 space-y-4">
      <h2 id="comments-heading" className="text-xl font-semibold text-slate-900">Comments</h2>
      {!data && <Loading />}
      {data?.error && <p className="text-sm text-destructive">{data.error}</p>}
      {data?.ok && (
        <>
          <CommentBox me={data.me} lessonId={lessonId} onSent={reload} />
          {data.comments.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No comments yet. Be the first to write one.</p>
          ) : (
            <ul className="space-y-4">
              {data.comments.map((c) => (
                <Thread key={c.id} comment={c} me={data.me} lessonId={lessonId} onChanged={reload} />
              ))}
            </ul>
          )}
          {data.total > data.comments.length && (
            <button type="button" onClick={() => setTake(take + 20)} className="text-sm font-semibold text-brand-600 hover:underline">
              Show more comments
            </button>
          )}
        </>
      )}
    </section>
  );
}
