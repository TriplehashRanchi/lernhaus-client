import { Suspense, cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireCreator } from "@/lib/auth";
import { loadPreview } from "@/lib/learn";
import { CourseOverview } from "@/components/learn/course-overview";
import { CourseOutlineSkeleton } from "@/components/ui/page-skeletons";

// The title and the page both need this; cache() makes them share one load per request.
const load = cache(async (id) => {
  await connection();
  const { creator } = await requireCreator(`/dashboard/courses/${id}/preview`);
  return loadPreview(creator.id, id);
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await load(id);
  return { title: data ? `Preview · ${data.course.title}` : "Preview" };
}

// The course page as a student sees it, for the creator who made it (any status, every lesson open).
async function Outline({ params }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) notFound();
  return (
    <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
      <CourseOverview data={data} certificate={null} hrefBase={`/dashboard/courses/${id}/preview`} preview />
    </main>
  );
}

export default function PreviewCoursePage({ params }) {
  return (
    <Suspense fallback={<CourseOutlineSkeleton fullScreen />}>
      <Outline params={params} />
    </Suspense>
  );
}
