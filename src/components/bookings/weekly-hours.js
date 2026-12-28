"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DAYS } from "@/lib/hashcal-meta";

const time = "h-10 rounded-lg border border-border bg-background px-2 text-sm";
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

// week: one list of { startTime, endTime } per day, Sunday first.
export function WeeklyHours({ week, onChange }) {
  const setDay = (day, windows) => onChange(week.map((w, i) => (i === day ? windows : w)));
  const set = (day, n, key, value) => setDay(day, week[day].map((w, i) => (i === n ? { ...w, [key]: value } : w)));

  return (
    <div className="divide-y divide-border rounded-xl border border-border">
      {ORDER.map((day) => (
        <div key={day} className="flex flex-wrap items-start gap-3 px-4 py-3">
          <label className="flex h-10 w-32 items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4" checked={week[day].length > 0} onChange={(e) => setDay(day, e.target.checked ? [{ startTime: "09:00", endTime: "18:00" }] : [])} />
            {DAYS[day]}
          </label>
          <div className="space-y-2">
            {week[day].length === 0 && <p className="flex h-10 items-center text-sm text-muted-foreground">Not available</p>}
            {week[day].map((w, n) => (
              <div key={n} className="flex items-center gap-2">
                <input type="time" aria-label={`${DAYS[day]} from`} value={w.startTime} onChange={(e) => set(day, n, "startTime", e.target.value)} className={time} />
                <span className="text-sm text-muted-foreground">to</span>
                <input type="time" aria-label={`${DAYS[day]} to`} value={w.endTime} onChange={(e) => set(day, n, "endTime", e.target.value)} className={time} />
                <Button type="button" variant="ghost" aria-label={`Remove this ${DAYS[day]} time`} onClick={() => setDay(day, week[day].filter((_, i) => i !== n))}>
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
          {week[day].length > 0 && (
            <Button type="button" variant="ghost" className="ml-auto h-10" onClick={() => setDay(day, [...week[day], { startTime: "", endTime: "" }])}>
              <Plus className="h-4 w-4" aria-hidden /> Add time
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
