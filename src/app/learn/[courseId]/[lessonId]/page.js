import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, ChevronRight, Lock } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { Curriculum, lessonMeta, lockText } from "@/components/learn/curriculum";
import { CompleteButton } from "@/components/learn/complete-button";
import { LessonMedia, LessonText, hasVideoBand } from "@/components/learn/lesson-view";
import { ProgressBar } from "@/components/learn/progress-bar";
import { FullPageSpinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

async function load(courseId, lessonId) {
  await connection();
  const user = await requireUser(`/learn/${courseId}/${lessonId}`);
  const data = await loadLearning(user.id, courseId);
  const entry = data?.flat.find((l) => l.id === lessonId);
  if (!data || !entry) return null;
  return { data, entry };
}

export async function generateMetadata({ params }) {
  const { courseId, lessonId } = await params;
  const found = await load(courseId, lessonId);
  return { title: found ? `${found.entry.title} · ${found.data.course.title}` : "Lesson", robots: { index: false } };
}

const navBtn = "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors";

async function Player({ params }) {
  const { courseId, lessonId } = await params;
  const found = await load(courseId, lessonId);
  if (!found) notFound();
  const { data, entry } = found;
  const { course, sections, flat } = data;
  const section = sections.find((s) => s.id === entry.sectionId);
  const sectionNo = sections.findIndex((s) => s.id === entry.sectionId) + 1;
  const index = flat.findIndex((l) => l.id === entry.id);
  const prev = flat[index - 1] ?? null;
  const next = flat[index + 1] ?? null;
  const meta = lessonMeta[entry.type] ?? lessonMeta.TEXT;

  // The content of a closed lesson is never read from the database.
  const lesson = entry.locked ? null : await db.lesson.findUnique({ where: { id: entry.id } });
  const band = lesson && hasVideoBand(lesson);

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100vh-73px)] lg:flex-none lg:flex-row lg:overflow-hidden">
      <main className="min-w-0 flex-1 lg:overflow-y-auto">
        <article aria-label="Lesson">
          {band && (
            <div className="flex justify-center bg-slate-950 lg:h-[calc(100vh-73px-210px)]">
              <LessonMedia lesson={lesson} />
            </div>
          )}

          <div className="mx-auto max-w-4xl px-4 py-5 sm:px-8 lg:py-4">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
              <Link href="/learn" className="hover:text-slate-900">
                My courses
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              <Link href={`/learn/${course.id}`} className="hover:text-slate-900">
                {course.title}
              </Link>
            </nav>

            <p className="mt-3 text-sm text-slate-500">
              Section {sectionNo}: {section?.title} · {meta.label}
            </p>
            <h1 className="mt-1.5 break-words text-xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-2xl">{entry.title}</h1>

            {lesson ? (
              <div className="mt-6 space-y-6">
                {!band && <LessonMedia lesson={lesson} />}
                <LessonText lesson={lesson} />
              </div>
            ) : (
              <div role="status" className="mt-6 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
                <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden />
                <h2 className="mt-3 text-lg font-semibold text-slate-900">This lesson is not open yet</h2>
                <p className="mt-1 text-sm text-slate-500">{section ? lockText(section.access) : ""}</p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              {prev && !prev.locked ? (
                <Link href={`/learn/${course.id}/${prev.id}`} className={cn(navBtn, "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50")}>
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Previous
                </Link>
              ) : (
                <span className="hidden w-24 sm:block" />
              )}

              {lesson && <CompleteButton key={entry.id} courseId={course.id} lessonId={entry.id} initialDone={entry.done} />}

              {next &&
                (next.locked ? (
                  <span className={cn(navBtn, "cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400")} aria-disabled="true">
                    <Lock className="h-4 w-4" aria-hidden /> Next lesson is locked
                  </span>
                ) : (
                  <Link
                    href={`/learn/${course.id}/${next.id}`}
                    className={cn(navBtn, entry.done ? "bg-brand-600 text-white hover:bg-brand-700" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50")}
                  >
                    Next <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ))}
            </div>
          </div>
        </article>
      </main>

      <aside
        aria-label="Course contents"
        className="border-t border-slate-200 bg-white lg:h-full lg:w-[24rem] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0"
      >
        <div className="space-y-4 p-4">
          <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-5 text-white shadow-md">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">Your progress</p>
            <p className="mt-1 line-clamp-2 text-base font-semibold">{course.title}</p>
            <div className="mt-3">
              <ProgressBar done={data.doneCount} total={data.total} tone="light" />
            </div>
          </div>
          <Curriculum courseId={course.id} sections={sections} currentId={entry.id} compact />
        </div>
      </aside>
    </div>
  );
}

export default function LessonPage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Player params={params} />
    </Suspense>
  );
}
