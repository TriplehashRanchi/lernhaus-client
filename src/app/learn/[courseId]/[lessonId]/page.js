import { Suspense, cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireLearner } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { LessonPlayer } from "@/components/learn/lesson-player";
import { TopbarSkeleton } from "@/components/ui/page-skeletons";
import LessonLoading from "./loading";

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
  return <LessonPlayer data={data} entry={entry} hrefBase={`/learn/${courseId}`} />;
}

export default function LessonPage({ params }) {
  return (
    <Suspense
      fallback={
        <>
          <TopbarSkeleton />
          <LessonLoading />
        </>
      }
    >
      <Player params={params} />
    </Suspense>
  );
}
