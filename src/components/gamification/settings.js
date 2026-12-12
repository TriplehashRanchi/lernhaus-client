"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { toggleCourse, toggleLeaderboard } from "@/app/dashboard/gamification/actions";
import { useRunner } from "@/components/courses/use-runner";
import { cn } from "@/lib/utils";

function Switch({ on, disabled, label, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60", on ? "bg-primary" : "bg-slate-300")}
    >
      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition", on ? "translate-x-5.5" : "translate-x-0.5")} />
    </button>
  );
}

const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

export function GamificationSettings({ courses, showLeaderboard }) {
  const { run, pending } = useRunner();
  const [query, setQuery] = useState("");
  const shown = courses.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold">Show the leaderboard to students</h2>
          <p className="text-sm text-muted-foreground">They see each other as a first name and initial. Off, only you see the ranking.</p>
        </div>
        <Switch on={showLeaderboard} disabled={pending} label="Show the leaderboard to students" onClick={() => run(() => toggleLeaderboard(!showLeaderboard), { success: showLeaderboard ? "Leaderboard hidden from students" : "Students can see the leaderboard" })} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="px-6 pb-4 pt-6">
          <h2 className="text-2xl font-semibold tracking-tight">Courses</h2>
          <p className="mt-1 text-sm text-muted-foreground">Switch gamification on for a course. Only what students do from then on earns points.</p>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search course by name"
              aria-label="Search courses"
              className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
            />
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">{courses.length === 0 ? "You have no courses yet." : "No course matches your search."}</p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[34rem] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">Course</th>
                  <th scope="col" className={cn(divider, "w-40")}>Status</th>
                  <th scope="col" className={cn(divider, "w-44 text-center")}>Gamification</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id} className="border-b border-border last:border-0">
                    <td className="px-6 py-5 text-lg font-semibold">{c.title}</td>
                    <td data-label="Status" className="px-4 py-5">
                      <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", c.status === "PUBLISHED" ? "bg-green-600 text-white" : "bg-slate-200 text-slate-700")}>
                        {c.status === "PUBLISHED" ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td data-label="Gamification" className="px-4 py-5 text-center">
                      <Switch on={c.enabled} disabled={pending} label={`Gamification for ${c.title}`} onClick={() => run(() => toggleCourse(c.id, !c.enabled), { success: c.enabled ? "Gamification turned off" : "Gamification turned on" })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
