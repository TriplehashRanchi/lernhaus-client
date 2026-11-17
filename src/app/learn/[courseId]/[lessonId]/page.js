import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { Curriculum, lockText } from "@/components/learn/curriculum";
import { CompleteButton } from "@/components/learn/complete-button";
import { LessonView } from "@/components/learn/lesson-view";
import { ProgressBar } from "@/components/learn/progress-bar";
import { FullPageSpinner } from "@/components/ui/spinner";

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

const navLink = "inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted";

async function Player({ params }) {
  const { courseId, lessonId } = await params;
  const found = await load(courseId, lessonId);
  if (!found) notFound();
  const { data, entry } = found;
  const { course, sections, flat } = data;
  const section = sections.find((s) => s.id === entry.sectionId);
  const index = flat.findIndex((l) => l.id === entry.id);
  const prev = flat[index - 1] ?? null;
  const next = flat[index + 1] ?? null;

  // The content of a closed lesson is never read from the database.
  const lesson = entry.locked ? null : await db.lesson.findUnique({ where: { id: entry.id } });

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8">
      <Link href={`/learn/${course.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {course.title}
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <article aria-label="Lesson" className="min-w-0">
          <p className="text-sm text-muted-foreground">{section?.title}</p>
          <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{entry.title}</h1>

          <div className="mt-6">
            {lesson ? (
              <LessonView lesson={lesson} />
            ) : (
              <div role="status" className="rounded-2xl border border-border bg-background px-6 py-10 text-center">
                <Lock className="mx-auto h-8 w-8 text-slate-400" aria-hidden />
                <h2 className="mt-3 text-lg font-semibold">This lesson is not open yet</h2>
                <p className="mt-1 text-sm text-muted-foreground">{section ? lockText(section.access) : ""}</p>
              </div>
            )}
          </div>

          {lesson && (
            <div className="mt-8 border-t border-border pt-6">
              <CompleteButton key={entry.id} courseId={course.id} lessonId={entry.id} initialDone={entry.done} />
            </div>
          )}

          <nav aria-label="Lessons" className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {prev && !prev.locked ? (
              <Link href={`/learn/${course.id}/${prev.id}`} className={navLink}>
                <ArrowLeft className="h-4 w-4" aria-hidden /> Previous
              </Link>
            ) : (
              <span />
            )}
            {next &&
              (next.locked ? (
                <span className={`${navLink} cursor-not-allowed text-muted-foreground`} aria-disabled="true">
                  <Lock className="h-4 w-4" aria-hidden /> Next lesson is locked
                </span>
              ) : (
                <Link href={`/learn/${course.id}/${next.id}`} className={navLink}>
                  Next <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ))}
          </nav>
        </article>

        <aside aria-label="Course contents" className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-border bg-background p-4">
            <p className="mb-3 line-clamp-2 text-sm font-semibold">{course.title}</p>
            <ProgressBar done={data.doneCount} total={data.total} />
          </div>
          <Curriculum courseId={course.id} sections={sections} currentId={entry.id} />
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
