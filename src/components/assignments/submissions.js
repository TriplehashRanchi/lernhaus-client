"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, ClipboardList, X } from "lucide-react";
import { loadSubmission, loadSubmissions, saveReview } from "@/app/assignments/actions";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

// The course editor's Assignments tab: what students handed in, and marking their written answers.

const NETWORK = "Network problem. Please try again.";
const STATUS = {
  REVIEW: { label: "To mark", cls: "bg-amber-100 text-amber-800" },
  PASSED: { label: "Passed", cls: "bg-emerald-100 text-emerald-800" },
  FAILED: { label: "Not passed", cls: "bg-red-100 text-red-800" },
};
const date = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Pill({ status }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", STATUS[status].cls)}>{STATUS[status].label}</span>;
}

function Review({ id, onClose, onSaved }) {
  const [data, setData] = useState(null);
  const [marks, setMarks] = useState({});
  const [feedback, setFeedback] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    loadSubmission(id)
      .catch(() => ({ error: NETWORK }))
      .then((res) => {
        if (!live) return;
        setData(res);
        setFeedback(res.feedback ?? "");
        setMarks(Object.fromEntries((res.questions ?? []).filter((q) => q.type === "subjective").map((q) => [q.id, res.marks[q.id] ?? ""])));
      });
    return () => {
      live = false;
    };
  }, [id]);

  function save() {
    startTransition(async () => {
      const res = await saveReview(id, marks, feedback).catch(() => ({ error: NETWORK }));
      if (!res?.ok) return void toast.error(res?.error ?? NETWORK);
      toast.success(res.status === "PASSED" ? "Saved. The student passed." : "Saved. The student did not pass.");
      onSaved();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="Submission" onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-2xl flex-col bg-background shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold">{data?.student?.name ?? "Submission"}</h3>
            {data?.ok && <p className="truncate text-sm text-muted-foreground">{data.assignment} · {data.score} / {data.total}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-muted">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {!data && <div className="flex justify-center py-10"><Spinner size={28} /></div>}
          {data?.error && <p className="text-sm text-destructive">{data.error}</p>}
          {data?.ok &&
            data.questions.map((q, i) => (
              <div key={q.id} className="rounded-xl border border-border p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Question {i + 1}</p>
                <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-medium">{q.text}</p>
                {q.type === "subjective" ? (
                  <>
                    <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-muted p-3 text-sm">{data.answers[q.id] || "No answer"}</p>
                    <label className="mt-3 flex items-center gap-2 text-sm font-medium">
                      Marks
                      <input type="number" min={0} max={q.marks} value={marks[q.id] ?? ""} onChange={(e) => setMarks((m) => ({ ...m, [q.id]: e.target.value }))} className="h-10 w-24 rounded-lg border border-border px-3 outline-none focus:border-ring" />
                      out of {q.marks}
                    </label>
                  </>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {q.options.map((o) => {
                      const chosen = data.answers[q.id]?.includes(o.id);
                      return (
                        <li key={o.id} className={cn("flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm", o.correct ? "border-emerald-500 bg-emerald-50" : chosen ? "border-red-400 bg-red-50" : "border-border")}>
                          <span>{o.text || "Picture option"}</span>
                          <span className="flex items-center gap-1 text-xs font-semibold">
                            {chosen && "Chosen"}
                            {o.correct && <Check className="h-4 w-4 text-emerald-600" aria-label="Correct" />}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          {data?.ok && (
            <label className="block text-sm font-medium">
              Feedback for the student (optional)
              <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={2000} rows={3} className="mt-1.5 w-full rounded-lg border border-border p-3 font-normal outline-none focus:border-ring" />
            </label>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-border p-4">
          <Button variant="outline" size="lg" onClick={onClose}>Close</Button>
          <Button size="lg" onClick={save} disabled={pending || !data?.ok}>{pending && <Spinner size={16} />} Save</Button>
        </footer>
      </aside>
    </div>
  );
}

export function CourseSubmissions({ courseId, onToReview }) {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let live = true;
    loadSubmissions(courseId, page)
      .catch(() => ({ error: NETWORK }))
      .then((res) => {
        if (!live) return;
        setData(res);
        if (res.ok) onToReview(res.toReview);
      });
    return () => {
      live = false;
    };
  }, [courseId, page, version, onToReview]);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <h2 className="px-6 py-5 text-xl font-semibold">Assignments</h2>
      {!data && <div className="flex justify-center border-t border-border py-12"><Spinner size={28} /></div>}
      {data?.error && <p className="border-t border-border px-6 py-8 text-sm text-destructive">{data.error}</p>}
      {data?.ok && data.rows.length === 0 && (
        <div className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
          <ClipboardList className="mx-auto mb-3 h-8 w-8 text-slate-400" aria-hidden />
          Nothing handed in yet.
        </div>
      )}
      {data?.ok && data.rows.length > 0 && (
        <div className="overflow-x-auto border-t border-border">
          <table className="stack-table w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Student", "Assignment", "Score", "Status", "Handed in", ""].map((h, i) => (
                  <th key={i} scope="col" className="px-6 py-4 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="px-6 py-4">
                    <p className="font-semibold">{r.student.name}</p>
                    <p className="text-xs text-muted-foreground">{r.student.email}</p>
                  </td>
                  <td data-label="Assignment" className="px-6 py-4">{r.assignment}</td>
                  <td data-label="Score" className="whitespace-nowrap px-6 py-4">{r.status === "REVIEW" ? "—" : `${r.score} / ${r.total}`}</td>
                  <td data-label="Status" className="px-6 py-4"><Pill status={r.status} /></td>
                  <td data-label="Handed in" className="whitespace-nowrap px-6 py-4">{date(r.submittedAt)}</td>
                  <td className="px-6 py-4 text-right">
                    <Button variant="outline" size="lg" onClick={() => setOpen(r.id)}>{r.status === "REVIEW" ? "Mark" : "View"}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.ok && data.pages > 1 && (
        <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-3 text-sm">
          <Button variant="outline" size="lg" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>Previous</Button>
          Page {data.page} of {data.pages}
          <Button variant="outline" size="lg" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>Next</Button>
        </div>
      )}
      {open && (
        <Review
          id={open}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            setVersion((n) => n + 1);
          }}
        />
      )}
    </section>
  );
}
