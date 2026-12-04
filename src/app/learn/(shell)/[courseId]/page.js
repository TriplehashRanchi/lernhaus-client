import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { requireLearner } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { CourseOverview } from "@/components/learn/course-overview";
import { CourseOutlineSkeleton } from "@/components/ui/page-skeletons";

async function load(courseId) {
  await connection();
  const user = await requireLearner(`/learn/${courseId}`);
  return loadLearning(user.id, courseId);
}

// The student's certificate for this course, when they have earned one.
async function loadCertificate(courseId) {
  await connection();
  const user = await requireLearner(`/learn/${courseId}`);
  return db.certificate.findUnique({ where: { userId_courseId: { userId: user.id, courseId } }, select: { code: true, revokedAt: true } });
}

export async function generateMetadata({ params }) {
  const { courseId } = await params;
  const data = await load(courseId);
  return { title: data ? data.course.title : "Course", robots: { index: false } };
}

async function Outline({ params }) {
  const { courseId } = await params;
  const [data, certificate] = await Promise.all([load(courseId), loadCertificate(courseId)]);
  if (!data) notFound();
  return <CourseOverview data={data} certificate={certificate} hrefBase={`/learn/${courseId}`} />;
}

export default function CoursePage({ params }) {
  return (
    <Suspense fallback={<CourseOutlineSkeleton />}>
      <Outline params={params} />
    </Suspense>
  );
}
