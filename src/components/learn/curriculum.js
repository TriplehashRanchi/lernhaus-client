import Link from "next/link";
import { CheckCircle2, Circle, FileText, Headphones, ImageIcon, Link2, Lock, Play } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

const lessonIcon = { VIDEO: Play, TEXT: FileText, LINK: Link2, AUDIO: Headphones, IMAGE: ImageIcon, PDF: FileText };

// Why a section is closed, in plain words.
export function lockText(access) {
  if (access.unlockAt) return `Opens on ${formatIst(access.unlockAt)} (IST)`;
  if (access.byCompletion) return "Finish the previous section to open this one";
  return "Not open yet";
}

// The list of sections and lessons. Open lessons are links; locked ones are plain text with
// the reason. `currentId` highlights the lesson being watched.
export function Curriculum({ courseId, sections, currentId }) {
  return (
    <div className="space-y-4">
      {sections.map((s, i) => (
        <section key={s.id} aria-label={s.title} className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="border-b border-border px-4 py-3">
            <h2 className="break-words text-sm font-semibold">
              Section {i + 1}: {s.title}
            </h2>
            {!s.access.unlocked && (
              <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{lockText(s.access)}</span>
              </p>
            )}
          </div>
          <ul className="divide-y divide-border">
            {s.lessons.map((l) => {
              const Icon = lessonIcon[l.type] ?? FileText;
              const row = (
                <>
                  {l.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" aria-label="Completed" />
                  ) : l.locked ? (
                    <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Locked" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                  )}
                  <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                  <span className="min-w-0 flex-1 break-words">{l.title}</span>
                </>
              );
              const base = "flex items-center gap-3 px-4 py-3 text-sm";
              return (
                <li key={l.id}>
                  {l.locked ? (
                    <div className={cn(base, "text-muted-foreground")}>{row}</div>
                  ) : (
                    <Link
                      href={`/learn/${courseId}/${l.id}`}
                      aria-current={l.id === currentId ? "page" : undefined}
                      className={cn(base, "hover:bg-muted/60", l.id === currentId && "bg-brand-50 font-medium text-brand-700")}
                    >
                      {row}
                    </Link>
                  )}
                </li>
              );
            })}
            {s.lessons.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">No lessons yet.</li>}
          </ul>
        </section>
      ))}
    </div>
  );
}
