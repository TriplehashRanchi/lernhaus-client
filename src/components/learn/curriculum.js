import Link from "next/link";
import { Check, ChevronDown, ChevronRight, FileText, Headphones, ImageIcon, Link2, Lock, Play } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

export const lessonMeta = {
  VIDEO: { icon: Play, label: "Video" },
  TEXT: { icon: FileText, label: "Reading" },
  LINK: { icon: Link2, label: "Link" },
  AUDIO: { icon: Headphones, label: "Audio" },
  IMAGE: { icon: ImageIcon, label: "Image" },
  PDF: { icon: FileText, label: "PDF" },
};

// Why a section is closed, in plain words.
export function lockText(access) {
  if (access.unlockAt) return `Opens on ${formatIst(access.unlockAt)} (IST)`;
  if (access.byCompletion) return "Finish the previous section to open this one";
  return "Not open yet";
}

function minutes(sec) {
  return sec ? `${Math.max(1, Math.round(sec / 60))} min` : null;
}

// Circular progress for a section: the percentage inside, or a tick when everything is done.
function Ring({ pct, size = 44 }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const full = pct >= 100;
  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="4" className="stroke-slate-200" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(pct, 100)) / 100}
          className={full ? "stroke-green-600" : "stroke-brand-600"}
        />
      </svg>
      <span className="absolute text-[11px] font-semibold tabular-nums text-slate-700">
        {full ? <Check className="h-4 w-4 text-green-600" strokeWidth={3} /> : `${pct}%`}
      </span>
    </span>
  );
}

// The round icon at the start of a lesson row.
function Badge({ lesson, current }) {
  const Icon = (lessonMeta[lesson.type] ?? lessonMeta.TEXT).icon;
  const base = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full";
  if (lesson.done) {
    return (
      <span className={cn(base, "bg-green-600 text-white")} aria-label="Completed">
        <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (lesson.locked) {
    return (
      <span className={cn(base, "bg-slate-100 text-slate-400")} aria-label="Locked">
        <Lock className="h-4 w-4" aria-hidden />
      </span>
    );
  }
  return (
    <span className={cn(base, current ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-600")} aria-label={current ? "Playing now" : undefined}>
      <Icon className={cn("h-4 w-4", lesson.type === "VIDEO" && "ml-0.5 fill-current")} aria-hidden />
    </span>
  );
}

// One card per section: its title, how many lessons and minutes it holds, and a progress ring.
// Lessons are rows with a round icon on the left. A section folds open and closed from its header.
// `compact` is the narrow side-panel version.
export function Curriculum({ courseId, sections, currentId, compact = false }) {
  return (
    <div className="space-y-4">
      {sections.map((s, i) => {
        const done = s.lessons.filter((l) => l.done).length;
        const pct = s.lessons.length ? Math.round((done / s.lessons.length) * 100) : 0;
        const totalMin = Math.round(s.lessons.reduce((n, l) => n + (l.durationSec ?? 0), 0) / 60);
        return (
          <details key={s.id} open className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center gap-4 px-4 py-4 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
              <Ring pct={pct} size={compact ? 40 : 46} />
              <div className="min-w-0 flex-1">
                <h2 className={cn("break-words font-semibold leading-snug text-slate-900", compact ? "text-sm" : "text-base")}>
                  Section {i + 1}: {s.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {s.lessons.length} {s.lessons.length === 1 ? "lesson" : "lessons"}
                  {totalMin ? ` · ${totalMin} min` : ""} · {done} completed
                </p>
                {!s.access.unlocked && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                    <Lock className="h-3 w-3 shrink-0" aria-hidden />
                    <span>{lockText(s.access)}</span>
                  </p>
                )}
              </div>
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-not-open:-rotate-90" aria-hidden />
            </summary>

            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {s.lessons.map((l) => {
                const meta = lessonMeta[l.type] ?? lessonMeta.TEXT;
                const current = l.id === currentId;
                const length = minutes(l.durationSec);
                const row = (
                  <>
                    <Badge lesson={l} current={current} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block break-words text-sm leading-snug", current ? "font-semibold text-brand-700" : l.locked ? "text-slate-500" : "font-medium text-slate-900")}>
                        {l.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {meta.label}
                        {length ? ` · ${length}` : ""}
                      </span>
                    </span>
                    {!l.locked && <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />}
                  </>
                );
                const base = cn("flex items-center gap-3.5 px-4 py-3 sm:px-5", compact && "py-2.5");
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <div className={base}>{row}</div>
                    ) : (
                      <Link
                        href={`/learn/${courseId}/${l.id}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(base, "transition-colors", current ? "bg-brand-50" : "hover:bg-slate-50")}
                      >
                        {row}
                      </Link>
                    )}
                  </li>
                );
              })}
              {s.lessons.length === 0 && <li className="px-5 py-3 text-sm text-slate-500">No lessons yet.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
