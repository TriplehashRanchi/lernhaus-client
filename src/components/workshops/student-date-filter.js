"use client";

import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";

// The date range above the student's workshop list: the same box as on the creator's Workshops page. It changes the
// address (?from=...&to=...), and the page reads it.
export function StudentDateFilter({ tab, from, to }) {
  const router = useRouter();

  function filter(patch) {
    const p = new URLSearchParams({ ...(tab === "completed" ? { tab } : {}), from, to, ...patch });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    router.push(`/learn/workshops${p.size ? `?${p}` : ""}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 pt-4 sm:px-6">
      <div className="flex h-11 w-full items-center gap-2 rounded-lg border border-border px-3 text-sm sm:w-auto">
        <label htmlFor="sw-from" className="sr-only">
          Start date
        </label>
        <input id="sw-from" type="date" value={from} max={to || undefined} onChange={(e) => filter({ from: e.target.value })} className="min-w-0 flex-1 bg-transparent outline-none" />
        <span className="text-slate-400" aria-hidden>
          →
        </span>
        <label htmlFor="sw-to" className="sr-only">
          End date
        </label>
        <input id="sw-to" type="date" value={to} min={from || undefined} onChange={(e) => filter({ to: e.target.value })} className="min-w-0 flex-1 bg-transparent outline-none" />
        <CalendarDays className="h-4 w-4 text-slate-500" aria-hidden />
      </div>
      {(from || to) && (
        <button type="button" onClick={() => filter({ from: "", to: "" })} className="text-sm font-medium text-brand-700 hover:underline">
          Clear dates
        </button>
      )}
    </div>
  );
}
