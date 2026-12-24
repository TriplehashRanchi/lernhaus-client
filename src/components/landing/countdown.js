"use client";

import { useEffect, useState } from "react";

function parts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    ["days", Math.floor(s / 86400)],
    ["hrs", Math.floor((s % 86400) / 3600)],
    ["min", Math.floor((s % 3600) / 60)],
    ["sec", s % 60],
  ];
}

// Counts down to a real date (ISO string). Shows nothing until it is mounted, and nothing once the date passes.
export function Countdown({ ends, compact, boxed, className = "" }) {
  const target = new Date(ends).getTime();
  const [now, setNow] = useState(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  if (now === null || Number.isNaN(target) || target <= now) return null;
  const items = parts(target - now);

  // The big version for the closing section: a panel of number tiles with a label on top.
  if (boxed) {
    const names = { days: "Days", hrs: "Hours", min: "Mins", sec: "Secs" };
    return (
      <div className={`mx-auto w-fit rounded-3xl border border-white/10 bg-white/[0.04] px-5 py-5 sm:px-8 sm:py-6 ${className}`} role="timer" aria-label="Time left">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">Offer ends in</p>
        <div className="mt-4 flex items-start justify-center gap-2 sm:gap-3">
          {items.map(([label, value], i) => (
            <div key={label} className="flex items-start gap-2 sm:gap-3">
              {i > 0 && <span className="pt-2 text-2xl font-bold text-brand-500 sm:pt-2.5 sm:text-3xl">:</span>}
              <div>
                <div className="min-w-12 rounded-xl border border-white/10 bg-gradient-to-b from-white/[0.10] to-white/[0.03] px-2 py-2 text-2xl font-extrabold tabular-nums shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] sm:min-w-16 sm:text-4xl">{String(value).padStart(2, "0")}</div>
                <div className="mt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">{names[label]}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`} role="timer" aria-label="Time left">
      {items.map(([label, value]) => (
        <div key={label} className={compact ? "flex items-baseline gap-0.5" : "min-w-16 rounded-2xl border border-white/15 bg-white/5 px-3 py-3 text-center"}>
          <div className={compact ? "text-sm font-bold tabular-nums" : "text-3xl font-bold tabular-nums"}>{String(value).padStart(2, "0")}</div>
          <div className={compact ? "text-[10px] uppercase text-white/60" : "mt-0.5 text-xs uppercase tracking-wider text-white/60"}>{label}</div>
        </div>
      ))}
    </div>
  );
}
