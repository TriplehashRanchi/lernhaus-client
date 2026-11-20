import Link from "next/link";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { CertificateEditor } from "@/components/certificates/certificate-editor";

export const metadata = { title: "Create certificate" };

export default async function NewCertificatePage() {
  const { creator } = await requireCreator("/dashboard/certificates/new");
  // Courses that do not have a certificate yet.
  const courses = await db.course.findMany({
    where: { creatorId: creator.id, status: { not: "ARCHIVED" }, certificateTemplate: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true },
  });
  if (courses.length === 0) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">Every course has a certificate</h1>
        <p className="mt-2 text-muted-foreground">Create a course first, or edit one of your existing certificates.</p>
        <Link href="/dashboard/certificates" className="mt-4 inline-block font-medium text-brand-700 hover:underline">
          Back to certificates
        </Link>
      </div>
    );
  }
  return <CertificateEditor courses={courses} initial={null} creatorName={creator.displayName} />;
}
