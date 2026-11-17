import Link from "next/link";
import { CheckCircle2, ChevronDown, FileText, Headphones, ImageIcon, Link2, Lock, Play, PlayCircle } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

// How each kind of lesson looks in lists: icon, short label and icon colour.
export const lessonMeta = {
  VIDEO: { icon: Play, label: "Video", tone: "bg-rose-50 text-rose-600", ink: "text-rose-500" },
  TEXT: { icon: FileText, label: "Reading", tone: "bg-sky-50 text-sky-600", ink: "text-sky-500" },
  LINK: { icon: Link2, label: "Link", tone: "bg-amber-50 text-amber-600", ink: "text-amber-500" },
  AUDIO: { icon: Headphones, label: "Audio", tone: "bg-violet-50 text-violet-600", ink: "text-violet-500" },
  IMAGE: { icon: ImageIcon, label: "Image", tone: "bg-emerald-50 text-emerald-600", ink: "text-emerald-500" },
  PDF: { icon: FileText, label: "PDF", tone: "bg-orange-50 text-orange-600", ink: "text-orange-500" },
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

// One card holding every section. A section is a grey header bar that folds open and closed, with
// slim lesson rows under it. Open lessons are links; locked ones are plain text, and the reason is
// shown under the section header. `currentId` highlights the lesson being watched.
export function Curriculum({ courseId, sections, currentId, compact = false }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      {sections.map((s, i) => {
        const done = s.lessons.filter((l) => l.done).length;
        const allDone = s.lessons.length > 0 && done === s.lessons.length;
        return (
          <details key={s.id} open className={cn("group", i > 0 && "border-t border-border")}>
            <summary className="flex cursor-pointer list-none items-center gap-3 bg-slate-50 px-4 py-3 hover:bg-slate-100/80 [&::-webkit-details-marker]:hidden">
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-not-open:-rotate-90" aria-hidden />
              <h2 className={cn("min-w-0 flex-1 break-words font-semibold leading-snug", compact ? "text-sm" : "text-[15px]")}>
                Section {i + 1}: {s.title}
              </h2>
              {!s.access.unlocked && <Lock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />}
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                  allDone ? "bg-green-100 text-green-700" : "bg-white text-slate-600 ring-1 ring-slate-200"
                )}
              >
                {done}/{s.lessons.length}
              </span>
            </summary>
            {!s.access.unlocked && (
              <p className="flex items-start gap-2 border-t border-amber-100 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{lockText(s.access)}</span>
              </p>
            )}
            <ul>
              {s.lessons.map((l) => {
                const meta = lessonMeta[l.type] ?? lessonMeta.TEXT;
                const Icon = meta.icon;
                const current = l.id === currentId;
                const length = minutes(l.durationSec);
                const row = (
                  <>
                    {l.done ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" aria-label="Completed" />
                    ) : l.locked ? (
                      <Lock className="h-[18px] w-[18px] shrink-0 text-slate-400" aria-label="Locked" />
                    ) : current ? (
                      <PlayCircle className="h-5 w-5 shrink-0 text-brand-600" aria-label="Playing now" />
                    ) : (
                      <span className="h-5 w-5 shrink-0 rounded-full border-2 border-slate-300" aria-hidden />
                    )}
                    <span className={cn("min-w-0 flex-1 break-words text-sm leading-snug", current && "font-semibold text-brand-700")}>{l.title}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <Icon className={cn("h-4 w-4", meta.ink, l.locked && "opacity-50")} aria-hidden />
                      {!compact && <span className="hidden sm:inline">{meta.label}</span>}
                      {length && <span className={cn(!compact && "before:mr-1.5 before:content-['·']")}>{length}</span>}
                    </span>
                  </>
                );
                const base = "flex items-center gap-3 border-l-[3px] border-t border-t-border/70 px-4 py-2.5";
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <div className={cn(base, "border-l-transparent text-muted-foreground")}>{row}</div>
                    ) : (
                      <Link
                        href={`/learn/${courseId}/${l.id}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(base, "transition hover:bg-slate-50", current ? "border-l-brand-600 bg-brand-50" : "border-l-transparent")}
                      >
                        {row}
                      </Link>
                    )}
                  </li>
                );
              })}
              {s.lessons.length === 0 && <li className="border-t border-border/70 px-4 py-3 text-sm text-muted-foreground">No lessons yet.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
