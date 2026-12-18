"use client";

import { Trash2 } from "lucide-react";
import { deleteStudent } from "@/app/dashboard/students/actions";
import { askConfirm } from "@/components/confirm";
import { useRunner } from "@/components/courses/use-runner";

// The red bin on a Students row: removes the student from this school (all their access to its courses).
export function DeleteStudent({ userId, name }) {
  const { run, pending } = useRunner();
  return (
    <button
      type="button"
      aria-label={`Delete ${name}`}
      title="Delete student"
      disabled={pending}
      onClick={async () => {
        const ok = await askConfirm({
          title: "Delete student",
          message: `${name} will be removed from your school: they lose access to all your courses, and their progress and certificates are erased. Their account and your sales records stay.`,
          action: "Delete student",
        });
        if (ok) run(() => deleteStudent(userId), { success: "Student deleted" });
      }}
      className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-destructive outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      <Trash2 className="h-5 w-5" aria-hidden />
    </button>
  );
}
