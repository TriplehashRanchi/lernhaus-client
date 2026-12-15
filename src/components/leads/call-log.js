"use client";

import { useState } from "react";
import { CalendarClock, Clock, PhoneCall } from "lucide-react";
import { logLeadCall, setLeadFollowUp } from "@/app/dashboard/leads/actions";
import { useRunner } from "@/components/courses/use-runner";
import { CALL_OUTCOMES, callOutcome, followUpPreset, leadStatus } from "@/lib/lead-meta";
import { cn } from "@/lib/utils";

const input = "h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50";
const PRESETS = [
  ["Tomorrow", 1],
  ["In 2 days", 2],
  ["Next week", 7],
];

// "3 min" or "45 s" for a call length in seconds.
const length = (sec) => (sec >= 60 ? `${Math.round(sec / 60)} min` : `${sec} s`);

// The calling part of a lead's drawer: log a call (what came of it, a note, how long, when to call next), the next
// follow-up, and the history of calls. `calls` and `followUp` come ready to show from the page.
export function CallLog({ id, calls, followUp }) {
  const { run, pending } = useRunner();
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [minutes, setMinutes] = useState("");
  const [when, setWhen] = useState("");
  const picked = outcome ? callOutcome(outcome) : null;

  const save = () =>
    run(() => logLeadCall(id, { outcome, note, minutes, followUp: when }), {
      success: "Call saved",
      onDone: () => (setOutcome(""), setNote(""), setMinutes(""), setWhen("")),
    });

  return (
    <section aria-label="Calls" className="space-y-4 rounded-xl border border-border p-4">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <PhoneCall className="h-4 w-4 text-brand-600" aria-hidden /> Log a call
      </h3>

      <div role="radiogroup" aria-label="What came of the call" className="flex flex-wrap gap-2">
        {CALL_OUTCOMES.map((o) => {
          const on = outcome === o.key;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setOutcome(on ? "" : o.key)}
              className={cn("h-9 rounded-full border px-3.5 text-sm font-medium transition", on ? `${leadStatus(o.status).cls} border-transparent` : "border-border bg-background hover:bg-muted")}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {picked && <p className="text-xs text-muted-foreground">The lead will move to “{leadStatus(picked.status).label}”.</p>}

      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={3} placeholder="What was said? (optional)" aria-label="Call note" className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50" />

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-muted-foreground">
          Length (minutes)
          <input type="number" min="0" max="600" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} className={cn(input, "mt-1 block w-32 text-foreground")} />
        </label>
        <label className="text-sm text-muted-foreground">
          Call again (India time)
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={cn(input, "mt-1 block text-foreground")} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map(([label, days]) => (
          <button key={label} type="button" onClick={() => setWhen(followUpPreset(days))} className="h-8 rounded-full bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200">
            {label} 11 am
          </button>
        ))}
        {when && (
          <button type="button" onClick={() => setWhen("")} className="text-xs font-medium text-brand-700 hover:underline">
            No follow-up
          </button>
        )}
      </div>

      <button type="button" disabled={pending || !outcome} onClick={save} className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
        Save call
      </button>

      <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3", followUp ? (followUp.overdue ? "bg-red-50" : "bg-brand-50") : "bg-muted/50")}>
        <div className="flex items-center gap-3">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-white shadow-sm", followUp?.overdue ? "text-destructive" : "text-brand-600")}>
            <CalendarClock className="h-4.5 w-4.5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Next follow-up</p>
            {followUp ? (
              <p className={cn("text-sm font-semibold", followUp.overdue && "text-destructive")}>
                {followUp.label}
                {followUp.overdue && " · overdue"}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Not set</p>
            )}
          </div>
        </div>
        {followUp && (
          <button type="button" disabled={pending} onClick={() => run(() => setLeadFollowUp(id, ""), { success: "Follow-up cleared" })} className="h-8 rounded-full bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50">
            Clear
          </button>
        )}
      </div>

      {calls.length > 0 && (
        <div className="border-t border-border pt-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Call history ({calls.length})</p>
          <ol aria-label="Call history" className="space-y-3">
            {calls.map((c) => {
              const o = callOutcome(c.outcome);
              return (
                <li key={c.id} className="space-y-2 rounded-xl border border-border bg-background p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", leadStatus(o.status).cls)}>{o.label}</span>
                    <span className="flex items-center gap-3 text-xs text-muted-foreground">
                      {c.durationSec ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden /> {length(c.durationSec)}
                        </span>
                      ) : null}
                      <span>{c.when}</span>
                    </span>
                  </div>
                  {c.note && <p className="whitespace-pre-wrap break-words text-sm">{c.note}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {c.byName && <span>Called by {c.byName}</span>}
                    {c.followUp && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Call again {c.followUp}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
