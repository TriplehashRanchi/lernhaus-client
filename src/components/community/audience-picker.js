"use client";

import { useState } from "react";
import { ArrowLeft, Search, X } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// "Who can see this post?": everyone, or only the students of the courses ticked here. It takes over the
// post window until the creator saves or goes back.
//   courses: [{ id, title, status }]   value: { all, ids }
//   onSave(value) / onBack()
export function AudiencePicker({ courses, value, onSave, onBack, onClose }) {
  const [all, setAll] = useState(value.all);
  const [ids, setIds] = useState(new Set(value.ids));
  const [query, setQuery] = useState("");

  const shown = courses.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));
  const everyShownTicked = shown.length > 0 && shown.every((c) => ids.has(c.id));
  const toggle = (id) =>
    setIds((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleShown = () =>
    setIds((s) => {
      const next = new Set(s);
      for (const c of shown) {
        if (everyShownTicked) next.delete(c.id);
        else next.add(c.id);
      }
      return next;
    });

  const canSave = all || ids.size > 0;
  const round = "flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200/60";
  const choice = (on) => cn("flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition", on ? "border-brand-600 bg-brand-50" : "border-border hover:bg-slate-50");

  return (
    <>
      <div className="relative flex shrink-0 items-center justify-between px-5 pb-3 pt-5">
        <button type="button" onClick={onBack} aria-label="Back" className={round}>
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <DialogTitle className="text-xl font-semibold">Who can see this post?</DialogTitle>
        <button type="button" onClick={onClose} aria-label="Close" className={round}>
          <X className="h-5 w-5" aria-hidden />
        </button>
        <DialogDescription className="sr-only">Choose which students see this post in their feed.</DialogDescription>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-4">
        <div className="space-y-2">
          <button type="button" onClick={() => setAll(true)} className={choice(all)} aria-pressed={all}>
            <span className={cn("mt-0.5 h-4 w-4 shrink-0 rounded-full border-2", all ? "border-brand-600 bg-brand-600 ring-2 ring-inset ring-white" : "border-slate-400")} />
            <span>
              <span className="block text-[15px] font-semibold">Everyone</span>
              <span className="block text-sm text-muted-foreground">All your students, whatever they bought.</span>
            </span>
          </button>
          <button type="button" onClick={() => setAll(false)} className={choice(!all)} aria-pressed={!all}>
            <span className={cn("mt-0.5 h-4 w-4 shrink-0 rounded-full border-2", !all ? "border-brand-600 bg-brand-600 ring-2 ring-inset ring-white" : "border-slate-400")} />
            <span>
              <span className="block text-[15px] font-semibold">Selected courses</span>
              <span className="block text-sm text-muted-foreground">Only students of the courses you tick below.</span>
            </span>
          </button>
        </div>

        {!all && (
          <div className="space-y-3">
            <label className="flex h-11 items-center gap-2 rounded-xl border border-border px-3 focus-within:ring-2 focus-within:ring-brand-200">
              <Search className="h-4 w-4 text-slate-500" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search course by name" aria-label="Search course by name" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-500" />
            </label>
            {courses.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-muted-foreground">You have no courses yet. Create a course first, or show the post to everyone.</p>
            ) : (
              <>
                <label className="flex cursor-pointer items-center gap-2 text-[15px]">
                  <input type="checkbox" checked={everyShownTicked} onChange={toggleShown} className="h-4 w-4 accent-[var(--color-brand-600,#d6420a)]" /> Select all
                </label>
                <ul className="space-y-2">
                  {shown.map((c) => (
                    <li key={c.id}>
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-4 py-3 hover:bg-slate-50">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px]">{c.title}</span>
                          <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide", c.status === "PUBLISHED" ? "bg-green-600 text-white" : "bg-slate-200 text-slate-700")}>
                            {c.status === "PUBLISHED" ? "Published" : "Draft"}
                          </span>
                        </span>
                        <input type="checkbox" checked={ids.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Show to students of ${c.title}`} className="h-4 w-4 shrink-0 accent-[var(--color-brand-600,#d6420a)]" />
                      </label>
                    </li>
                  ))}
                  {shown.length === 0 && <li className="text-sm text-muted-foreground">No course matches your search.</li>}
                </ul>
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end px-6 py-4">
        <button
          type="button"
          onClick={() => onSave({ all, ids: [...ids] })}
          disabled={!canSave}
          className="h-11 rounded-xl bg-brand-600 px-7 text-base font-semibold text-white transition hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-400"
        >
          Save changes
        </button>
      </div>
    </>
  );
}
