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

const navBtn = "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition";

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
  const MetaIcon = meta.icon;

  // The content of a closed lesson is never read from the database.
  const lesson = entry.locked ? null : await db.lesson.findUnique({ where: { id: entry.id } });

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
        <Link href="/learn" className="font-medium hover:text-slate-900">
          My courses
        </Link>
        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
        <Link href={`/learn/${course.id}`} className="font-medium hover:text-slate-900">
          {course.title}
        </Link>
      </nav>

      <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <article aria-label="Lesson" className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1", meta.tone)}>
              <MetaIcon className="h-3.5 w-3.5" aria-hidden /> {meta.label}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
              Section {sectionNo}: {section?.title}
            </span>
          </div>
          <h1 className="mt-3 break-words text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">{entry.title}</h1>

          <div className="mt-6">
            {lesson ? (
              <LessonView lesson={lesson} />
            ) : (
              <div role="status" className="rounded-3xl border border-border bg-background px-6 py-14 text-center shadow-sm">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                  <Lock className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-4 text-xl font-semibold">This lesson is not open yet</h2>
                <p className="mt-1 text-sm text-muted-foreground">{section ? lockText(section.access) : ""}</p>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3 shadow-sm sm:p-4">
            <div className="order-2 sm:order-1">
              {prev && !prev.locked ? (
                <Link href={`/learn/${course.id}/${prev.id}`} className={cn(navBtn, "border border-border bg-background hover:bg-muted")}>
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Previous
                </Link>
              ) : (
                <span className="inline-block w-24" />
              )}
            </div>

            <div className="order-1 w-full sm:order-2 sm:w-auto">
              {lesson && <CompleteButton key={entry.id} courseId={course.id} lessonId={entry.id} initialDone={entry.done} />}
            </div>

            <div className="order-3">
              {next &&
                (next.locked ? (
                  <span className={cn(navBtn, "cursor-not-allowed border border-border bg-muted text-muted-foreground")} aria-disabled="true">
                    <Lock className="h-4 w-4" aria-hidden /> Next lesson is locked
                  </span>
                ) : (
                  <Link
                    href={`/learn/${course.id}/${next.id}`}
                    className={cn(navBtn, entry.done ? "bg-brand-600 text-white hover:bg-brand-700" : "border border-border bg-background hover:bg-muted")}
                  >
                    Next <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                ))}
            </div>
          </div>
        </article>

        <aside aria-label="Course contents" className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-5 text-white shadow-md">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">Your progress</p>
            <p className="mt-1 line-clamp-2 text-base font-semibold">{course.title}</p>
            <div className="mt-3">
              <ProgressBar done={data.doneCount} total={data.total} tone="light" />
            </div>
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
