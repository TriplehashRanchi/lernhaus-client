import Link from "next/link";
import { Award, BookOpen, CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import { CertificateEditor } from "@/components/certificates/certificate-editor";
import { cn } from "@/lib/utils";

export const metadata = { title: "Create certificate" };

// Shown when there is no course left to make a certificate for.
function NothingToCreate({ hasCourses }) {
  const Icon = hasCourses ? CheckCircle2 : BookOpen;
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-card p-8 text-center sm:p-10">
        <span className={cn("mx-auto flex h-16 w-16 items-center justify-center rounded-full", hasCourses ? "bg-emerald-50 text-emerald-600" : "bg-brand-50 text-brand-600")}>
          <Icon className="h-8 w-8" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{hasCourses ? "All your courses have a certificate" : "Create a course first"}</h1>
        <p className="mt-2 text-muted-foreground">
          {hasCourses
            ? "Each course gets one certificate. To change how one looks, open it from your certificates and edit it."
            : "A certificate belongs to a course, so you need at least one course before you can create one."}
        </p>
        <div className="mt-7 flex flex-col-reverse justify-center gap-3 sm:flex-row">
          <Link href="/dashboard/certificates" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-5")}>
            <Award className="mr-2 h-4 w-4" aria-hidden /> View certificates
          </Link>
          {!hasCourses && (
            <Link href="/dashboard/courses" className={cn(buttonVariants(), "h-11 px-5")}>
              Create a course
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default async function NewCertificatePage() {
  const { creator } = await requireModule("certificates", "/dashboard/certificates/new");
  // Courses that do not have a certificate yet.
  const courses = await db.course.findMany({
    where: { creatorId: creator.id, status: { not: "ARCHIVED" }, certificateTemplate: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true },
  });
  if (courses.length === 0) {
    const total = await db.course.count({ where: { creatorId: creator.id, status: { not: "ARCHIVED" } } });
    return <NothingToCreate hasCourses={total > 0} />;
  }
  return <CertificateEditor courses={courses} initial={null} creatorName={creator.displayName} />;
}
