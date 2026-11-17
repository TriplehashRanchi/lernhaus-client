// A slim progress bar with a plain text label, e.g. "2 of 10 lessons · 20%".
// tone="light" is for use on the gradient banners.
export function ProgressBar({ done, total, label = true, tone = "default" }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const light = tone === "light";
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Course progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className={`h-2 w-full overflow-hidden rounded-full ${light ? "bg-white/25" : "bg-slate-200"}`}
      >
        <div className={`h-full rounded-full transition-all ${light ? "bg-white" : "bg-brand-600"}`} style={{ width: `${pct}%` }} />
      </div>
      {label && (
        <p className={`mt-2 text-xs ${light ? "font-medium text-white/85" : "text-slate-600"}`}>
          {done} of {total} {total === 1 ? "lesson" : "lessons"} · {pct}%
        </p>
      )}
    </div>
  );
}
