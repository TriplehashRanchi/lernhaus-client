// A slim progress bar with a plain text label, e.g. "20% complete · 2 of 10 lessons".
export function ProgressBar({ done, total, label = true }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Course progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
      </div>
      {label && (
        <p className="mt-2 text-xs text-slate-600">
          {done} of {total} {total === 1 ? "lesson" : "lessons"} · {pct}%
        </p>
      )}
    </div>
  );
}
