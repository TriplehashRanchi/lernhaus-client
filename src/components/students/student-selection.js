"use client";

import { createContext, useContext, useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteStudents } from "@/app/dashboard/students/actions";
import { askConfirm } from "@/components/confirm";
import { useRunner } from "@/components/courses/use-runner";

const Selection = createContext(null);

// Wraps the students table: which rows are ticked, and the bar for deleting them. `pageIds` are the students on this page.
export function StudentSelection({ pageIds, children }) {
  const [picked, setPicked] = useState(() => new Set());
  const toggle = (id) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  const everyOnPage = pageIds.length > 0 && pageIds.every((id) => picked.has(id));
  const togglePage = () => setPicked(everyOnPage ? new Set() : new Set(pageIds));
  const clear = () => setPicked(new Set());
  return <Selection.Provider value={{ picked, toggle, everyOnPage, togglePage, clear }}>{children}</Selection.Provider>;
}

export function RowCheck({ id, label }) {
  const s = useContext(Selection);
  return <input type="checkbox" checked={s.picked.has(id)} onChange={() => s.toggle(id)} aria-label={`Select ${label}`} className="h-4 w-4 cursor-pointer accent-brand-600" />;
}

export function HeaderCheck() {
  const s = useContext(Selection);
  return <input type="checkbox" checked={s.everyOnPage} onChange={s.togglePage} aria-label="Select all students on this page" className="h-4 w-4 cursor-pointer accent-brand-600" />;
}

// Appears when rows are ticked: "3 selected", Delete and Clear.
export function BulkBar() {
  const s = useContext(Selection);
  const { run, pending } = useRunner();
  const count = s.picked.size;
  if (!count) return null;

  const remove = async () => {
    const ok = await askConfirm({
      title: count === 1 ? "Delete student" : `Delete ${count} students`,
      message: `${count === 1 ? "This student" : `These ${count} students`} will be removed from your school: they lose access to all your courses, and their progress and certificates are erased. Their accounts and your sales records stay.`,
      action: count === 1 ? "Delete student" : `Delete ${count} students`,
    });
    if (ok) run(() => deleteStudents([...s.picked]), { success: count === 1 ? "Student deleted" : `${count} students deleted`, onDone: s.clear });
  };

  return (
    <div role="region" aria-label="Selected students" className="flex flex-wrap items-center gap-3 border-y border-brand-600/20 bg-brand-50 px-4 py-3 sm:px-6">
      <span className="text-sm font-semibold text-brand-700">{count} selected</span>
      <button type="button" disabled={pending} onClick={remove} className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-background px-3.5 text-sm font-medium text-red-700 outline-none hover:bg-red-50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50">
        <Trash2 className="h-4 w-4" aria-hidden /> Delete
      </button>
      <button type="button" onClick={s.clear} className="text-sm font-medium text-brand-700 underline underline-offset-2">
        Clear
      </button>
    </div>
  );
}
