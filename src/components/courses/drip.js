"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { saveDrip } from "@/app/dashboard/courses/actions";
import { inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { DRIP_TYPES, toIstInput } from "@/lib/drip";
import { cn } from "@/lib/utils";

function snapshot(type, days, at) {
  return JSON.stringify({ type, days, at });
}

export function Drip({ courseId, dripType, modules, hydrated }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [type, setType] = useState(dripType);
  const [days, setDays] = useState(() =>
    Object.fromEntries(modules.map((m) => [m.id, m.dripAfterDays == null ? "" : String(m.dripAfterDays)]))
  );
  const [at, setAt] = useState(() => Object.fromEntries(modules.map((m) => [m.id, toIstInput(m.dripAt)])));
  const [saved, setSaved] = useState(() => snapshot(dripType, days, at));
  const [errors, setErrors] = useState({});

  // Sections added or removed after this tab mounted still need an entry to show.
  const sections = modules.map((m) => ({ ...m, days: days[m.id] ?? "", at: at[m.id] ?? "" }));
  const dirty = snapshot(type, days, at) !== saved;

  function save() {
    setErrors({});
    const payload = { dripType: type, sections: sections.map((s) => ({ moduleId: s.id, days: s.days, at: s.at })) };
    startTransition(async () => {
      try {
        const res = await saveDrip(courseId, payload);
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        setSaved(snapshot(type, days, at));
        toast.success("Drip schedule saved");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-5">
        <h2 className="text-xl font-semibold">Drip schedule</h2>
        <Button
          size="lg"
          onClick={save}
          disabled={pending || !hydrated || !dirty}
          className={cn(
            "min-w-20 font-semibold",
            dirty ? "bg-slate-900 text-white hover:bg-slate-800" : "bg-slate-200 text-slate-900"
          )}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>

      <div className="space-y-6 p-6">
        <div>
          <h3 className="text-lg font-semibold">Drip type</h3>
          <p className="mt-1 text-sm text-muted-foreground">Select when the content will be unlocked.</p>
          <div role="radiogroup" aria-label="Drip type" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DRIP_TYPES.map((t) => {
              const selected = type === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setType(t.value)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50",
                    selected ? "border-brand-600 bg-brand-50/50" : "border-border hover:bg-muted"
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      selected ? "border-brand-600" : "border-slate-300"
                    )}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-brand-600" />}
                  </span>
                  <span className="min-w-0 flex-1 font-medium">{t.label}</span>
                  <span
                    title={t.help}
                    aria-label={t.help}
                    className="flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full border border-slate-500 text-[10px] font-semibold text-slate-600"
                  >
                    ?
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {modules.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
            Add sections in the Curriculum tab first.
          </p>
        ) : type === "NO_DRIP" ? (
          <p className="rounded-xl border border-border bg-surface px-4 py-5 text-sm text-muted-foreground">
            Everything is available as soon as a student joins.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {sections.map((s, i) => {
              const n = s.lessons.length;
              return (
                <li key={s.id} className="px-5 py-5">
                  <h4 className="text-lg font-semibold">
                    Section {i + 1}: {s.title}
                  </h4>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {n} {n === 1 ? "Chapter" : "Chapters"}
                  </p>

                  {type === "ENROLMENT_DATE" && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 text-base">
                      <span>will be unlocked</span>
                      <span className="flex items-stretch overflow-hidden rounded-lg border border-border">
                        <input
                          inputMode="numeric"
                          value={s.days}
                          onChange={(e) => setDays((d) => ({ ...d, [s.id]: e.target.value }))}
                          maxLength={3}
                          placeholder="0"
                          aria-label={`Days after enrolment before ${s.title} unlocks`}
                          aria-invalid={Boolean(errors[s.id])}
                          className="h-12 w-24 bg-background px-3 text-center text-base outline-none focus:bg-brand-50/40"
                        />
                        <span className="flex items-center border-l border-border bg-surface px-4 text-sm">days</span>
                      </span>
                      <span>after enrolment</span>
                    </div>
                  )}

                  {type === "SPECIFIC_DATE" && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 text-base">
                      <span>will be unlocked on</span>
                      <input
                        type="datetime-local"
                        value={s.at}
                        onChange={(e) => setAt((a) => ({ ...a, [s.id]: e.target.value }))}
                        aria-label={`Date and time when ${s.title} unlocks`}
                        aria-invalid={Boolean(errors[s.id])}
                        className={cn(inputClass, "h-12 w-auto text-base")}
                      />
                      <span className="text-sm text-muted-foreground">IST (Indian Standard Time)</span>
                    </div>
                  )}

                  {type === "COMPLETION" && (
                    <p className="mt-4 text-base">
                      {i === 0
                        ? "Available straight away."
                        : `Unlocks after the student completes Section ${i}: ${sections[i - 1].title}.`}
                    </p>
                  )}

                  {errors[s.id] && (
                    <p role="alert" className="mt-2 text-sm text-destructive">
                      {errors[s.id]}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
