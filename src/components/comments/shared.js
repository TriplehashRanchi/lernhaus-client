"use client";

import { useState, useTransition } from "react";
import { SendHorizontal } from "lucide-react";
import { postComment } from "@/app/comments/actions";
import { Person } from "@/components/qna/shared";
import { toast } from "@/components/toast";
import { Spinner } from "@/components/ui/spinner";

// Pieces shared by the comments under a lesson and the creator's side panel.

export const NETWORK = "Network problem. Please try again.";

// "9s", "12m", "3h", "5d", then the date.
export function ago(iso) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// Your picture, a rounded box and a send button. Enter sends; Shift + Enter starts a new line.
export function CommentBox({ me, lessonId, parentId = null, placeholder = "Add a comment…", autoFocus = false, onSent }) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const ready = text.trim() && !pending;

  function send(e) {
    e.preventDefault();
    if (!ready) return;
    startTransition(async () => {
      const res = await postComment({ lessonId, parentId, body: text }).catch(() => ({ error: NETWORK }));
      if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
      setText("");
      onSent();
    });
  }

  return (
    <form onSubmit={send} className="flex items-end gap-3">
      <Person author={me} />
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && send(e)}
        placeholder={placeholder}
        aria-label={parentId ? "Your reply" : "Your comment"}
        autoFocus={autoFocus}
        maxLength={2000}
        rows={1}
        className="max-h-40 min-h-11 flex-1 resize-none rounded-3xl bg-slate-200/70 px-5 py-2.5 text-base outline-none placeholder:text-slate-500"
        style={{ fieldSizing: "content" }}
      />
      <button type="submit" disabled={!ready} aria-label="Send" title="Send" className="flex h-11 w-11 items-center justify-center rounded-full text-brand-600 hover:bg-slate-100 disabled:text-slate-400">
        {pending ? <Spinner size={20} /> : <SendHorizontal className="h-6 w-6" aria-hidden />}
      </button>
    </form>
  );
}
