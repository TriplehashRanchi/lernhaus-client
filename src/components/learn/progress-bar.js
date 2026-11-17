// A progress bar with a text label, e.g. "3 of 8 lessons · 38%".
// tone="light" is for use on the dark hero banner.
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
        className={`h-2.5 w-full overflow-hidden rounded-full ${light ? "bg-white/25" : "bg-brand-100"}`}
      >
        <div
          className={`h-full rounded-full transition-all ${light ? "bg-white" : "bg-gradient-to-r from-brand-500 to-brand-700"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {label && (
        <p className={`mt-2 text-xs font-medium ${light ? "text-white/85" : "text-muted-foreground"}`}>
          {done} of {total} {total === 1 ? "lesson" : "lessons"} · {pct}%
        </p>
      )}
    </div>
  );
}
