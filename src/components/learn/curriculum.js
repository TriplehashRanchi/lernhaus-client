import Link from "next/link";
import { Check, ChevronDown, FileText, Headphones, ImageIcon, Link2, Lock, Play } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

// Same look as the creator's content page: every section is a white card with a dark arrow-shaped
// title tab, and every chapter is a soft grey row with a round dark type badge.
const ARROW = "[clip-path:polygon(0_0,calc(100%-16px)_0,100%_50%,calc(100%-16px)_100%,0_100%)]";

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

function TypeBadge({ type }) {
  const Icon = (lessonMeta[type] ?? lessonMeta.TEXT).icon;
  return (
    <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-700">
      <Icon className={cn("h-3 w-3 text-white", type === "VIDEO" && "ml-px fill-white")} />
    </span>
  );
}

// Status on the right of a chapter row.
function Status({ lesson }) {
  if (lesson.done) {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-600 text-white" aria-label="Completed">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (lesson.locked) return <Lock className="h-4 w-4 shrink-0 text-slate-500" aria-label="Locked" />;
  return null;
}

// Sections and chapters. A section folds open and closed when its title tab is clicked. Open
// chapters are links; locked ones are plain rows, and the reason shows under the section title.
// `currentId` marks the chapter being watched. `compact` is the narrow version for the side panel.
export function Curriculum({ courseId, sections, currentId, compact = false }) {
  return (
    <div className="space-y-4">
      {sections.map((s, i) => {
        const done = s.lessons.filter((l) => l.done).length;
        return (
          <details key={s.id} open className="group rounded-2xl border border-border bg-background pb-4">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 pt-4 [&::-webkit-details-marker]:hidden">
              <h2
                className={cn(
                  "-ml-px min-w-0 max-w-[88%] break-words bg-slate-900 py-2.5 pl-4 pr-9 text-sm font-semibold leading-snug text-white",
                  ARROW
                )}
              >
                Section {i + 1}: {s.title}
              </h2>
              <span className="flex shrink-0 items-center gap-2 pr-4 pt-2.5 text-xs text-slate-500">
                <span className="tabular-nums">
                  {done} / {s.lessons.length}
                </span>
                <ChevronDown className="h-4 w-4 transition-transform group-not-open:-rotate-90" aria-hidden />
              </span>
            </summary>

            {!s.access.unlocked && (
              <p className={cn("mt-3 flex items-center gap-1.5 text-xs text-slate-500", compact ? "px-4" : "px-5 sm:pl-12")}>
                <Lock className="h-3 w-3 shrink-0" aria-hidden />
                <span>{lockText(s.access)}</span>
              </p>
            )}

            <ol className={cn("mt-4 space-y-2.5", compact ? "px-3" : "px-4 sm:pl-12 sm:pr-5")}>
              {s.lessons.map((l, n) => {
                const current = l.id === currentId;
                const length = minutes(l.durationSec);
                const row = (
                  <>
                    <span className="shrink-0 font-semibold">{compact ? `${n + 1}.` : `Chapter ${n + 1}:`}</span>
                    <TypeBadge type={l.type} />
                    <span className="min-w-0 flex-1 break-words">{l.title}</span>
                    {length && <span className="shrink-0 text-xs tabular-nums text-slate-500">{length}</span>}
                    <Status lesson={l} />
                  </>
                );
                const base = "flex items-center gap-3 rounded-xl px-4 py-3 text-sm";
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <div className={cn(base, "bg-slate-100 text-slate-500")}>{row}</div>
                    ) : (
                      <Link
                        href={`/learn/${courseId}/${l.id}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          base,
                          "transition-colors",
                          current ? "bg-brand-50 text-slate-900 ring-1 ring-brand-600" : "bg-slate-100 text-slate-900 hover:bg-slate-200/70"
                        )}
                      >
                        {row}
                      </Link>
                    )}
                  </li>
                );
              })}
              {s.lessons.length === 0 && <li className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-500">No chapters yet.</li>}
            </ol>
          </details>
        );
      })}
    </div>
  );
}
