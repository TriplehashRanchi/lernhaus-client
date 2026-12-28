"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { addQuestion, removeQuestion, updateQuestion } from "@/app/dashboard/bookings/page-actions";
import { hasChoices, QUESTION_TYPES } from "@/lib/hashcal-meta";

const input = "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:ring-3 focus:ring-ring/50";
const EMPTY = { label: "", type: "text", required: false, options: [] };

// The extra questions of one booking page. Name and email are always asked.
export function QuestionsEditor({ pageId, questions }) {
  const router = useRouter();
  const [editing, setEditing] = useState(null); // null, or the question being added or changed
  const [pending, startTransition] = useTransition();

  function run(action, done) {
    startTransition(async () => {
      const res = await action().catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Network problem. Please try again.");
      toast.success(done);
      setEditing(null);
      router.refresh();
    });
  }

  function save(e) {
    e.preventDefault();
    const q = { ...editing, options: editing.choices.split("\n") };
    run(() => (editing.id ? updateQuestion(pageId, editing.id, q) : addQuestion(pageId, q)), "Question saved");
  }

  async function remove(q) {
    const yes = await askConfirm({ title: "Remove question", message: `Stop asking “${q.label}”? Past answers are kept.`, action: "Remove" });
    if (yes) run(() => removeQuestion(pageId, q.id), "Question removed");
  }

  const edit = (q) => setEditing({ ...q, choices: q.options.join("\n") });

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-background p-6">
      <div>
        <h2 className="text-lg font-semibold">Questions</h2>
        <p className="text-sm text-muted-foreground">Name and email are always asked.</p>
      </div>
      {questions.length > 0 && (
        <ul className="divide-y divide-border">
          {questions.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{q.label}</p>
                <p className="text-sm text-muted-foreground">
                  {QUESTION_TYPES.find((t) => t.value === q.type)?.label ?? q.type}
                  {q.required && " · Required"}
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => edit(q)} disabled={pending}>
                  Edit
                </Button>
                <Button type="button" variant="outline" className="text-destructive" onClick={() => remove(q)} disabled={pending}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <form onSubmit={save} className="space-y-4 rounded-xl bg-slate-50 p-4">
          <label className="block text-sm font-medium">
            Question
            <input className={`${input} mt-1.5`} value={editing.label} onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
          </label>
          <label className="block text-sm font-medium">
            Kind of answer
            <select className={`${input} mt-1.5`} value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>
              {QUESTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {hasChoices(editing.type) && (
            <label className="block text-sm font-medium">
              Choices, one on each line
              <textarea rows={4} className="mt-1.5 w-full rounded-xl border border-border bg-background p-3 text-sm" value={editing.choices} onChange={(e) => setEditing({ ...editing, choices: e.target.value })} />
            </label>
          )}
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4" checked={editing.required} onChange={(e) => setEditing({ ...editing, required: e.target.checked })} />
            Required
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save question"}
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="outline" onClick={() => edit(EMPTY)}>
          Add question
        </Button>
      )}
    </section>
  );
}
