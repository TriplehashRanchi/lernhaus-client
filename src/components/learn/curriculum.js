import Link from "next/link";
import { CheckCircle2, ChevronDown, FileText, Headphones, ImageIcon, Link2, Lock, Play, PlayCircle } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

// How each kind of lesson looks in lists: icon, short label, and a soft colour for the icon tile.
export const lessonMeta = {
  VIDEO: { icon: Play, label: "Video", tone: "bg-rose-50 text-rose-600" },
  TEXT: { icon: FileText, label: "Reading", tone: "bg-sky-50 text-sky-600" },
  LINK: { icon: Link2, label: "Link", tone: "bg-amber-50 text-amber-600" },
  AUDIO: { icon: Headphones, label: "Audio", tone: "bg-violet-50 text-violet-600" },
  IMAGE: { icon: ImageIcon, label: "Image", tone: "bg-emerald-50 text-emerald-600" },
  PDF: { icon: FileText, label: "PDF", tone: "bg-orange-50 text-orange-600" },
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

// The list of sections and lessons. Sections fold open and closed. Open lessons are links;
// locked ones are plain text, with the reason under the section title. `currentId` highlights
// the lesson being watched.
export function Curriculum({ courseId, sections, currentId, compact = false }) {
  return (
    <div className="space-y-3">
      {sections.map((s, i) => {
        const done = s.lessons.filter((l) => l.done).length;
        return (
          <details key={s.id} open className="group overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
              <div className="min-w-0 flex-1">
                <h2 className={cn("break-words font-semibold leading-snug", compact ? "text-sm" : "text-base")}>
                  Section {i + 1}: {s.title}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {done} / {s.lessons.length} completed
                </p>
              </div>
              {!s.access.unlocked && <Lock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />}
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            {!s.access.unlocked && (
              <p className="flex items-start gap-2 border-t border-amber-100 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{lockText(s.access)}</span>
              </p>
            )}
            <ul className="divide-y divide-border border-t border-border">
              {s.lessons.map((l, n) => {
                const meta = lessonMeta[l.type] ?? lessonMeta.TEXT;
                const Icon = meta.icon;
                const current = l.id === currentId;
                const length = minutes(l.durationSec);
                const row = (
                  <>
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", meta.tone, l.locked && "opacity-50")}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm leading-snug">
                        <span className="text-muted-foreground">{n + 1}. </span>
                        {l.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {meta.label}
                        {length ? ` · ${length}` : ""}
                      </span>
                    </span>
                    {l.done ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" aria-label="Completed" />
                    ) : l.locked ? (
                      <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Locked" />
                    ) : current ? (
                      <PlayCircle className="h-5 w-5 shrink-0 text-brand-600" aria-label="Playing now" />
                    ) : (
                      <span className="h-5 w-5 shrink-0 rounded-full border-2 border-slate-200" aria-hidden />
                    )}
                  </>
                );
                const base = "flex items-center gap-3 border-l-4 px-4 py-3";
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <div className={cn(base, "border-transparent text-muted-foreground")}>{row}</div>
                    ) : (
                      <Link
                        href={`/learn/${courseId}/${l.id}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(base, "transition hover:bg-muted/50", current ? "border-brand-600 bg-brand-50 font-medium" : "border-transparent")}
                      >
                        {row}
                      </Link>
                    )}
                  </li>
                );
              })}
              {s.lessons.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">No lessons yet.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
