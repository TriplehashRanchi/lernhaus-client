import Link from "next/link";
import { Check, ChevronDown, ChevronRight, ClipboardList, FileText, Headphones, ImageIcon, Link2, Lock, Play } from "lucide-react";
import { lockText } from "@/lib/drip";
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

export { lockText };

function minutes(sec) {
  return sec ? `${Math.max(1, Math.round(sec / 60))} min` : null;
}

function hoursAndMinutes(sec) {
  const m = Math.round(sec / 60);
  if (m < 1) return null;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

// "2hr 52min 50s", "34min 27s" or "45s".
function clock(sec) {
  const total = Math.max(0, Math.round(sec ?? 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h && `${h}hr`, m && `${m}min`, s && `${s}s`].filter(Boolean).join(" ") || null;
}

// The "Content" list beside a lesson: one flat row per section (its name and how many lessons are done) that opens with
// a click. The section holding the lesson being played is open. The student's overall progress is in the top bar.
// `hrefBase` is where lesson links point: the student area by default, the creator's preview otherwise.
export function CourseContentPanel({ courseId, sections, currentId, hrefBase = `/learn/${courseId}` }) {
  return (
    <section aria-label="Course content">
      <h2 className="px-4 sm:px-5 pb-4 pt-5 sm:pt-6 text-2xl font-semibold tracking-tight text-slate-800">Content</h2>
      <div className="divide-y divide-slate-200 pb-5 sm:pb-6">
        {sections.map((s) => {
          const done = s.lessons.filter((l) => l.done).length;
          const holdsCurrent = s.lessons.some((l) => l.id === currentId);
          return (
            <details key={s.id} open={holdsCurrent} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 sm:px-5 py-5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-800 group-open:hidden" aria-hidden />
                <ChevronDown className="hidden h-5 w-5 shrink-0 text-brand-600 group-open:block" aria-hidden />
                <h3 className="min-w-0 flex-1 break-words text-base font-semibold leading-snug text-slate-900">{s.title}</h3>
                <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-slate-500">
                  {!s.access.unlocked && <Lock className="h-3 w-3" aria-label="Locked" />}
                  {done} of {s.lessons.length}
                </span>
              </summary>

              {!s.access.unlocked && <p className="bg-amber-50 px-4 sm:px-5 py-2 text-xs font-medium text-amber-800">{lockText(s.access)}</p>}

              <ul className="pb-2">
                {s.lessons.map((l) => {
                  const TypeIcon = (lessonMeta[l.type] ?? lessonMeta.TEXT).icon;
                  const current = l.id === currentId;
                  const time = clock(l.durationSec);
                  const row = (
                    <>
                      <LessonStatus lesson={l} small />
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-700 text-white">
                        <TypeIcon className="h-3 w-3" fill="currentColor" aria-hidden />
                      </span>
                      <span className={cn("min-w-0 flex-1 break-words text-[15px] leading-snug", l.locked ? "text-slate-400" : current ? "font-semibold text-brand-700" : "text-slate-800")}>{l.title}</span>
                      {time && <span className="shrink-0 text-[13px] text-slate-500">{time}</span>}
                    </>
                  );
                  const base = "flex items-center gap-3 px-4 sm:px-5 py-4";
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
                {s.lessons.length === 0 && <li className="px-4 sm:px-5 py-3 text-sm text-slate-500">No lessons yet.</li>}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}

// The round mark at the start of a lesson row: a green tick when done, a lock when closed, an empty ring otherwise.
function LessonStatus({ lesson, small = false }) {
  const base = cn("flex shrink-0 items-center justify-center rounded-full", small ? "h-[18px] w-[18px]" : "ml-0.5 h-6 w-6");
  if (lesson.done) {
    return (
      <span className={cn(base, "bg-green-500 text-white")} aria-label="Completed">
        <Check className={small ? "h-3 w-3" : "h-3.5 w-3.5"} strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (lesson.locked) {
    return (
      <span className={cn(base, "text-slate-400")} aria-label="Locked">
        <Lock className={small ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden />
      </span>
    );
  }
  return <span className={cn(base, small ? "border-[1.5px] border-slate-300" : "border-2 border-slate-300")} aria-label="Not completed" />;
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const lessonsLine = (lessons) => {
  const time = clock(lessons.reduce((n, l) => n + (l.durationSec ?? 0), 0));
  return [count(lessons.length, "lesson", "lessons"), time].filter(Boolean).join(" • ");
};

// The course page's contents: a white panel with the size of the course, then one bordered row per section.
// A section opens with a click; the one holding `openId` (the lesson to do next) starts open, or else the first.
export function Curriculum({ courseId, sections, openId, hrefBase = `/learn/${courseId}` }) {
  const all = sections.flatMap((s) => s.lessons);
  const start = sections.find((s) => s.lessons.some((l) => l.id === openId)) ?? sections[0];
  return (
    <section aria-label="Course content" className="rounded-2xl bg-white p-3 sm:p-8">
      <h2 className="text-xl font-semibold tracking-tight text-slate-800 sm:text-2xl">Contents</h2>
      <p className="mt-1 text-sm text-slate-500 sm:mt-2 sm:text-[15px]">{[count(sections.length, "section", "sections"), lessonsLine(all)].join(" • ")}</p>

      <div className="mt-3 space-y-2 sm:mt-6 sm:space-y-3.5">
        {sections.map((s) => (
          <details key={s.id} open={s === start} className="group overflow-hidden rounded-lg border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4 sm:py-4 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-800 group-open:hidden" aria-hidden />
              <ChevronDown className="hidden h-5 w-5 shrink-0 text-brand-600 group-open:block" aria-hidden />
              <h3 className="min-w-0 flex-1 break-words text-base font-semibold leading-snug text-slate-900 sm:text-lg">{s.title}</h3>
              <span className="hidden shrink-0 text-[13px] text-slate-500 sm:block">{lessonsLine(s.lessons)}</span>
            </summary>

            <div className="border-t border-slate-200">
              {!s.access.unlocked && (
                <p className="flex items-center gap-1.5 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
                  <Lock className="h-3 w-3 shrink-0" aria-hidden />
                  <span>{lockText(s.access)}</span>
                </p>
              )}
              <ul className="py-1">
                {s.lessons.map((l) => {
                  const TypeIcon = (lessonMeta[l.type] ?? lessonMeta.TEXT).icon;
                  const detail = [l._count?.attachments ? `Resources (${l._count.attachments})` : null, clock(l.durationSec)].filter(Boolean).join(" • ");
                  const row = (
                    <>
                      <LessonStatus lesson={l} small />
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-700 text-white">
                        <TypeIcon className="h-3 w-3" fill="currentColor" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block break-words text-[15px] leading-snug sm:text-base", l.locked ? "text-slate-400" : "text-slate-800")}>{l.title}</span>
                        {detail && <span className="mt-0.5 block text-xs text-slate-500 sm:hidden">{detail}</span>}
                      </span>
                      {detail && <span className="hidden shrink-0 text-[13px] text-slate-500 sm:block">{detail}</span>}
                    </>
                  );
                  const base = "flex items-center gap-3 px-3 py-2.5 sm:gap-3.5 sm:px-4 sm:py-3.5";
                  return (
                    <li key={l.id}>
                      {l.locked ? (
                        <div className={base}>{row}</div>
                      ) : (
                        <Link href={`${hrefBase}/${l.id}`} className={cn(base, "transition-colors hover:bg-slate-50")}>
                          {row}
                        </Link>
                      )}
                    </li>
                  );
                })}
                {s.lessons.length === 0 && <li className="px-4 py-3.5 text-sm text-slate-500">No lessons yet.</li>}
              </ul>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
