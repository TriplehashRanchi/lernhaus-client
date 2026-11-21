import { Suspense, cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Lock } from "lucide-react";
import { db } from "@/lib/db";
import { requireLearner } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { CourseContentPanel, lockText } from "@/components/learn/curriculum";
import { CompleteButton } from "@/components/learn/complete-button";
import { LessonProgressProvider } from "@/components/learn/lesson-progress";
import { LessonAttachments } from "@/components/learn/attachments";
import { LessonMedia, LessonText, hasVideoBand } from "@/components/learn/lesson-view";
import { FullPageSpinner } from "@/components/ui/spinner";

// The title and the page both need this; cache() makes them share one load per request.
const load = cache(async (courseId, lessonId) => {
  await connection();
  const user = await requireLearner(`/learn/${courseId}/${lessonId}`);
  const data = await loadLearning(user.id, courseId);
  const entry = data?.flat.find((l) => l.id === lessonId);
  if (!data || !entry) return null;
  return { data, entry };
});

export async function generateMetadata({ params }) {
  const { courseId, lessonId } = await params;
  const found = await load(courseId, lessonId);
  return { title: found ? `${found.entry.title} · ${found.data.course.title}` : "Lesson", robots: { index: false } };
}

async function Player({ params }) {
  const { courseId, lessonId } = await params;
  const found = await load(courseId, lessonId);
  if (!found) notFound();
  const { data, entry } = found;
  const { course, sections } = data;
  const section = sections.find((s) => s.id === entry.sectionId);

  // The content of a closed lesson is never read from the database.
  const lesson = entry.locked ? null : await db.lesson.findUnique({ where: { id: entry.id } });
  const band = lesson && hasVideoBand(lesson);
  const isText = lesson?.type === "TEXT";
  // The bar under the lesson: its title on the left, the complete button on the right.
  const actions = (
    <div className="relative shrink-0 border-t border-slate-200 bg-background">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3">
        <h1 className="min-w-0 flex-1 break-words text-xl font-semibold leading-snug tracking-tight text-slate-900 sm:text-2xl">{entry.title}</h1>
        {lesson && (
          <div className="flex flex-wrap items-center gap-2">
            <LessonAttachments lessonId={entry.id} />
            <CompleteButton />
          </div>
        )}
      </div>
    </div>
  );

  // The middle of the left side. On a large screen it takes whatever height is left, so the media
  // fits and nothing on the left has to scroll (only long text scrolls inside its own area).
  let middle;
  if (!lesson) {
    middle = (
      <div className="px-4 py-4 sm:px-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div role="status" className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">This lesson is not open yet</h2>
          <p className="mt-1 text-sm text-slate-500">{section ? lockText(section.access) : ""}</p>
        </div>
      </div>
    );
  } else if (isText) {
    middle = (
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-8">
          <LessonText lesson={lesson} />
        </div>
      </div>
    );
  } else if (band) {
    middle = (
      <div className="flex justify-center bg-slate-950 lg:min-h-0 lg:flex-1">
        <LessonMedia lesson={lesson} />
      </div>
    );
  } else {
    middle = (
      <div className="px-4 py-4 sm:px-8 lg:min-h-0 lg:flex-1">
        <div className="mx-auto flex w-full max-w-5xl justify-center lg:h-full lg:items-center">
          <LessonMedia lesson={lesson} />
        </div>
      </div>
    );
  }

  return (
    <LessonProgressProvider key={entry.id} courseId={course.id} lessonId={entry.id} initialDone={entry.done}>
    <div className="flex flex-1 flex-col bg-surface lg:fixed lg:inset-x-0 lg:bottom-0 lg:top-[73px] lg:flex-none lg:flex-row lg:overflow-hidden">
      <main className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        <article aria-label="Lesson" className="flex flex-1 flex-col lg:min-h-0">
          {middle}
          {actions}
        </article>
      </main>

      <aside
        aria-label="Course contents"
        className="border-t border-slate-200 bg-white lesson-aside lg:h-full lg:overflow-y-auto lg:border-l lg:border-t-0"
      >
        <div className="p-4">
          <CourseContentPanel courseId={course.id} courseTitle={course.title} sections={sections} currentId={entry.id} doneCount={data.doneCount} total={data.total} />
        </div>
      </aside>
    </div>
    </LessonProgressProvider>
  );
}

export default function LessonPage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Player params={params} />
    </Suspense>
  );
}
