import Link from "next/link";
import { Check, ChevronDown, FileText, Headphones, ImageIcon, Link2, Lock, Play } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

// Lesson kinds: one grey icon and a short label. No colour coding, so the page stays calm.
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

// Status mark on the left of a lesson row.
function Status({ lesson, current }) {
  if (lesson.done) {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white" aria-label="Completed">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (lesson.locked) return <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Locked" />;
  return (
    <span
      className={cn("h-5 w-5 shrink-0 rounded-full border-2", current ? "border-brand-600" : "border-slate-300")}
      aria-label={current ? "Playing now" : undefined}
      aria-hidden={current ? undefined : true}
    />
  );
}

// Sections and lessons in one bordered list. A section is a heading row that folds open and
// closed, with plain lesson rows under it. Open lessons are links; locked ones are plain text and
// the reason is shown under the section heading. `currentId` marks the lesson being watched.
export function Curriculum({ courseId, sections, currentId, compact = false, flush = false }) {
  return (
    <div className={cn("divide-y divide-slate-200 bg-white", flush ? "border-y border-slate-200" : "overflow-hidden rounded-xl border border-slate-200")}>
      {sections.map((s, i) => {
        const done = s.lessons.filter((l) => l.done).length;
        return (
          <details key={s.id} open className="group">
            <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
              <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-not-open:-rotate-90" aria-hidden />
              <div className="min-w-0 flex-1">
                <h2 className={cn("break-words font-semibold leading-snug text-slate-900", compact ? "text-sm" : "text-[15px]")}>
                  Section {i + 1}: {s.title}
                </h2>
                {!s.access.unlocked && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="h-3 w-3 shrink-0" aria-hidden />
                    <span>{lockText(s.access)}</span>
                  </p>
                )}
              </div>
              <span className="mt-0.5 shrink-0 text-xs tabular-nums text-slate-500">
                {done} / {s.lessons.length}
              </span>
            </summary>
            <ul className="border-t border-slate-100">
              {s.lessons.map((l) => {
                const meta = lessonMeta[l.type] ?? lessonMeta.TEXT;
                const Icon = meta.icon;
                const current = l.id === currentId;
                const length = minutes(l.durationSec);
                const row = (
                  <>
                    <Status lesson={l} current={current} />
                    <span className={cn("min-w-0 flex-1 break-words text-sm leading-snug", current ? "font-semibold text-slate-900" : "text-slate-700")}>
                      {l.title}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                      {length ? <span className="tabular-nums">{length}</span> : compact ? null : <span>{meta.label}</span>}
                    </span>
                  </>
                );
                const base = "flex items-center gap-3 border-l-2 py-2.5 pl-[22px] pr-4";
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <div className={cn(base, "border-l-transparent opacity-60")}>{row}</div>
                    ) : (
                      <Link
                        href={`/learn/${courseId}/${l.id}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(base, "transition-colors hover:bg-slate-50", current ? "border-l-brand-600 bg-slate-50" : "border-l-transparent")}
                      >
                        {row}
                      </Link>
                    )}
                  </li>
                );
              })}
              {s.lessons.length === 0 && <li className="py-3 pl-[22px] pr-4 text-sm text-slate-500">No lessons yet.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
