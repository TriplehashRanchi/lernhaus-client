import { Suspense, cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireCreator } from "@/lib/auth";
import { loadPreview } from "@/lib/learn";
import { LessonPlayer } from "@/components/learn/lesson-player";
import { LessonSkeleton } from "@/components/ui/page-skeletons";

// The title and the page both need this; cache() makes them share one load per request.
const load = cache(async (id, lessonId) => {
  await connection();
  const { creator } = await requireCreator(`/dashboard/courses/${id}/preview/${lessonId}`);
  const data = await loadPreview(creator.id, id);
  const entry = data?.flat.find((l) => l.id === lessonId);
  if (!data || !entry) return null;
  return { data, entry };
});

export async function generateMetadata({ params }) {
  const { id, lessonId } = await params;
  const found = await load(id, lessonId);
  return { title: found ? `Preview · ${found.entry.title}` : "Preview" };
}

// One lesson as a student sees it, for the creator who made it. Nothing is saved here.
async function Player({ params }) {
  const { id, lessonId } = await params;
  const found = await load(id, lessonId);
  if (!found) notFound();
  return <LessonPlayer data={found.data} entry={found.entry} hrefBase={`/dashboard/courses/${id}/preview`} preview />;
}

export default function PreviewLessonPage({ params }) {
  return (
    <Suspense fallback={<LessonSkeleton fullScreen />}>
      <Player params={params} />
    </Suspense>
  );
}
