"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveDrip } from "@/app/dashboard/courses/actions";
import { inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Drip({ courseId, modules, hydrated }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [days, setDays] = useState(() =>
    Object.fromEntries(
      modules.flatMap((m) => m.lessons.map((l) => [l.id, l.dripAfterDays == null ? "" : String(l.dripAfterDays)]))
    )
  );
  const [errors, setErrors] = useState({});
  const lessonCount = modules.reduce((n, m) => n + m.lessons.length, 0);

  function save() {
    setErrors({});
    const entries = Object.entries(days).map(([lessonId, d]) => ({ lessonId, days: d }));
    startTransition(async () => {
      try {
        const res = await saveDrip(courseId, entries);
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success("Drip schedule saved");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Drip content</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Release lessons over time. Enter the number of days after a student joins; leave it empty to unlock
            the lesson straight away. Students will see the schedule once the player is live.
          </p>
        </div>
        <Button size="lg" onClick={save} disabled={pending || !hydrated || lessonCount === 0}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>

      {lessonCount === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
          Add lessons in the Curriculum tab first.
        </p>
      ) : (
        modules.map((m, i) => (
          <section key={m.id} aria-label={m.title} className="rounded-2xl border border-border bg-background">
            <h3 className="border-b border-border px-4 py-3 font-semibold">
              Section {i + 1}: {m.title}
            </h3>
            {m.lessons.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">No lessons in this section.</p>
            ) : (
              <ul className="divide-y divide-border">
                {m.lessons.map((l, li) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1 truncate">
                      {li + 1}. {l.title}
                    </span>
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      Unlock after
                      <input
                        inputMode="numeric"
                        value={days[l.id] ?? ""}
                        onChange={(e) => setDays((d) => ({ ...d, [l.id]: e.target.value }))}
                        maxLength={3}
                        placeholder="0"
                        aria-label={`Days before ${l.title} unlocks`}
                        aria-invalid={Boolean(errors[l.id])}
                        className={cn(inputClass, "h-9 w-20")}
                      />
                      days
                    </label>
                    {errors[l.id] && (
                      <p role="alert" className="w-full text-right text-sm text-destructive">
                        {errors[l.id]}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      )}
    </div>
  );
}
