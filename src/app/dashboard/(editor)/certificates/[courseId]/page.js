import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { CertificateEditor } from "@/components/certificates/certificate-editor";

export const metadata = { title: "Edit certificate" };

export default async function EditCertificatePage({ params }) {
  const { courseId } = await params;
  const { creator } = await requireModule("certificates", `/dashboard/certificates/${courseId}`);
  const course = await db.course.findFirst({
    where: { id: courseId, creatorId: creator.id },
    select: { id: true, title: true, certificateTemplate: true },
  });
  if (!course?.certificateTemplate) notFound();
  const t = course.certificateTemplate;
  const initial = { design: t.design, title: t.title, body: t.body, logoUrl: t.logoUrl, uniqueId: t.uniqueId, signatures: Array.isArray(t.signatures) ? t.signatures : [] };
  return <CertificateEditor courses={[{ id: course.id, title: course.title }]} initial={initial} creatorName={creator.displayName} fixedCourseId={course.id} />;
}
