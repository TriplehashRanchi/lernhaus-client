import Link from "next/link";
import { Check, ChevronDown, ClipboardList, FileText, Headphones, ImageIcon, Link2, Lock, Play } from "lucide-react";
import { formatIst } from "@/lib/drip";
import { cn } from "@/lib/utils";

export const lessonMeta = {
  VIDEO: { icon: Play, label: "Video" },
  TEXT: { icon: FileText, label: "Reading" },
  LINK: { icon: Link2, label: "Link" },
  AUDIO: { icon: Headphones, label: "Audio" },
  IMAGE: { icon: ImageIcon, label: "Image" },
  PDF: { icon: FileText, label: "PDF" },
  ASSIGNMENT: { icon: ClipboardList, label: "Assignment" },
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

function hoursAndMinutes(sec) {
  const m = Math.round(sec / 60);
  if (m < 1) return null;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

// The "Course Content" card beside a lesson: the course name with its size, an overall progress
// bar, then the sections. The section holding the lesson being played is open; the others are one
// line each and open with a click.
// `hrefBase` is where lesson links point: the student area by default, the creator's preview otherwise.
export function CourseContentPanel({ courseId, courseTitle, sections, currentId, doneCount, total, hrefBase = `/learn/${courseId}` }) {
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  const totalSec = sections.reduce((n, x) => n + x.lessons.reduce((m, l) => m + (l.durationSec ?? 0), 0), 0);
  const length = hoursAndMinutes(totalSec);
  return (
    <section aria-label="Course content" className="rounded-2xl   bg-white  ">
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">Course Content</h2>
      <div className="mt-4 border-t border-slate-200 pt-4">
        <p className="break-words text-lg font-semibold leading-snug tracking-tight text-slate-900">{courseTitle}</p>
        <p className="mt-1.5 text-sm font-medium text-slate-500">
          {total} {total === 1 ? "Lesson" : "Lessons"}
          {length ? ` · ${length}` : ""}
        </p>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-[15px] font-semibold text-slate-900">{pct}% completed</span>
          <span className="font-medium tabular-nums text-slate-500">
            {doneCount}/{total} lessons
          </span>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Course progress"
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="mt-5 border-t border-slate-200 pt-5">
        <SectionList hrefBase={hrefBase} sections={sections} currentId={currentId} />
      </div>
    </section>
  );
}

// The sections of a course, each a card with its lessons. Used beside a lesson (only the section being
// played is open) and on the course page (`openAll`: every section is open).
function SectionList({ hrefBase, sections, currentId, openAll = false }) {
  return (
    <div className="space-y-3">
          {sections.map((s, i) => {
            const done = s.lessons.filter((l) => l.done).length;
            const complete = s.lessons.length > 0 && done === s.lessons.length;
            const holdsCurrent = s.lessons.some((l) => l.id === currentId);
            return (
              <details key={s.id} open={openAll || holdsCurrent} className="group overflow-hidden rounded-xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer list-none items-center gap-3.5 px-4 py-3.5 hover:bg-slate-50 group-open:bg-slate-100 [&::-webkit-details-marker]:hidden">
                  {complete ? (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-500 text-white" aria-label="Section completed">
                      <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                    </span>
                  ) : s.access.unlocked ? (
                    <span className="h-7 w-7 shrink-0 rounded-full border-2 border-slate-300 bg-white" aria-hidden />
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-200 bg-slate-50 text-slate-400" aria-label="Locked">
                      <Lock className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-base font-semibold leading-snug tracking-tight text-slate-900">
                      {i + 1}. {s.title}
                    </h3>
                    <p className="mt-1 text-[13px] text-slate-500">
                      {s.lessons.length} {s.lessons.length === 1 ? "Lesson" : "Lessons"} · {done} completed
                    </p>
                  </div>
                  <ChevronDown className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden />
                </summary>

                {!s.access.unlocked && (
                  <p className="flex items-center gap-1.5 border-t border-slate-100 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
                    <Lock className="h-3 w-3 shrink-0" aria-hidden />
                    <span>{lockText(s.access)}</span>
                  </p>
                )}

                <ul>
                  {s.lessons.map((l) => {
                    const meta = lessonMeta[l.type] ?? lessonMeta.TEXT;
                    const TypeIcon = meta.icon;
                    const current = l.id === currentId;
                    const mins = minutes(l.durationSec);
                    const row = (
                      <>
                        <LessonStatus lesson={l} />
                        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700", current ? "bg-white" : "bg-slate-100")}>
                          <TypeIcon className="h-5 w-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block break-words text-[15px] leading-snug", l.locked ? "font-medium text-slate-400" : current ? "font-semibold text-brand-700" : "font-medium text-slate-800")}>{l.title}</span>
                          <span className="mt-1 block text-[13px] text-slate-500">
                            {meta.label}
                            {mins ? ` · ${mins}` : ""}
                          </span>
                        </span>
                      </>
                    );
                    const base = "relative flex items-center gap-3.5 px-4 py-3";
                    return (
                      <li key={l.id}>
                        {l.locked ? (
                          <div className={base}>{row}</div>
                        ) : (
                          <Link href={`${hrefBase}/${l.id}`} aria-current={current ? "page" : undefined} className={cn(base, "transition-colors", current ? "bg-brand-50" : "hover:bg-slate-50")}>
                            {row}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                  {s.lessons.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">No lessons yet.</li>}
                </ul>
              </details>
            );
          })}
    </div>
  );
}

// The round mark at the start of a lesson row: a green tick when done, a lock when closed, an empty ring otherwise.
function LessonStatus({ lesson }) {
  const base = "ml-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full";
  if (lesson.done) {
    return (
      <span className={cn(base, "bg-green-500 text-white")} aria-label="Completed">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (lesson.locked) {
    return (
      <span className={cn(base, "text-slate-400")} aria-label="Locked">
        <Lock className="h-4 w-4" aria-hidden />
      </span>
    );
  }
  return <span className={cn(base, "border-2 border-slate-300")} aria-label="Not completed" />;
}

// The whole curriculum, every section open (used on the course page).
export function Curriculum({ courseId, sections, currentId, hrefBase = `/learn/${courseId}` }) {
  return <SectionList hrefBase={hrefBase} sections={sections} currentId={currentId} openAll />;
}
