import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { sanitizeRichText } from "@/lib/rich-text";
import { Curriculum } from "@/components/learn/curriculum";
import { ProgressBar } from "@/components/learn/progress-bar";
import { buttonVariants } from "@/components/ui/button";
import { FullPageSpinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

async function load(courseId) {
  await connection();
  const user = await requireUser(`/learn/${courseId}`);
  return loadLearning(user.id, courseId);
}

export async function generateMetadata({ params }) {
  const { courseId } = await params;
  const data = await load(courseId);
  return { title: data ? data.course.title : "Course", robots: { index: false } };
}

async function Outline({ params }) {
  const { courseId } = await params;
  const data = await load(courseId);
  if (!data) notFound();
  const { course, sections, total, doneCount, next } = data;
  const started = doneCount > 0;
  const finished = total > 0 && doneCount === total;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My courses
      </Link>
      <h1 className="mt-4 break-words text-3xl font-semibold tracking-tight">{course.title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">By {course.creator.displayName}</p>

      <div className="mt-6 rounded-2xl border border-border bg-background p-5">
        <ProgressBar done={doneCount} total={total} />
        <div className="mt-4">
          {next ? (
            <Link href={`/learn/${course.id}/${next.id}`} className={cn(buttonVariants({ size: "lg" }), "h-11 font-semibold")}>
              {started ? "Continue learning" : "Start learning"}
            </Link>
          ) : finished ? (
            <p className="text-sm font-medium text-green-700">You have completed this course. Well done!</p>
          ) : total === 0 ? (
            <p className="text-sm text-muted-foreground">The creator is still adding lessons.</p>
          ) : (
            <p className="text-sm text-muted-foreground">More lessons open soon. See the schedule below.</p>
          )}
        </div>
      </div>

      {course.description && (
        <div className="rich-text mt-6 break-words" dangerouslySetInnerHTML={{ __html: sanitizeRichText(course.description) }} />
      )}

      <div className="mt-8">
        <Curriculum courseId={course.id} sections={sections} />
      </div>
    </main>
  );
}

export default function CoursePage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Outline params={params} />
    </Suspense>
  );
}
