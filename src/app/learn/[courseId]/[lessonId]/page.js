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
import { LessonView } from "@/components/learn/lesson-view";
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

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
        <Link href="/learn" className="hover:text-slate-900">
          My courses
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden />
        <Link href={`/learn/${course.id}`} className="hover:text-slate-900">
          {course.title}
        </Link>
      </nav>

      <div className="mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <article aria-label="Lesson" className="min-w-0">
          <p className="text-sm text-slate-500">
            Section {sectionNo}: {section?.title} · {meta.label}
          </p>
          <h1 className="mt-2 break-words text-2xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-3xl">{entry.title}</h1>

          <div className="mt-6">
            {lesson ? (
              <LessonView lesson={lesson} />
            ) : (
              <div role="status" className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
                <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden />
                <h2 className="mt-3 text-lg font-semibold text-slate-900">This lesson is not open yet</h2>
                <p className="mt-1 text-sm text-slate-500">{section ? lockText(section.access) : ""}</p>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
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
        </article>

        <aside aria-label="Course contents" className="min-w-0 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-slate-900">Course content</h2>
          <div className="mb-4 mt-3">
            <ProgressBar done={data.doneCount} total={data.total} />
          </div>
          <Curriculum courseId={course.id} sections={sections} currentId={entry.id} compact />
        </aside>
      </div>
    </main>
  );
}

export default function LessonPage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Player params={params} />
    </Suspense>
  );
}
