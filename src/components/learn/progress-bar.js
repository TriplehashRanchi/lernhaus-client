// A thin progress bar with a text label, e.g. "3 of 8 lessons".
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
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
      </div>
      {label && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {done} of {total} {total === 1 ? "lesson" : "lessons"} · {pct}%
        </p>
      )}
    </div>
  );
}
