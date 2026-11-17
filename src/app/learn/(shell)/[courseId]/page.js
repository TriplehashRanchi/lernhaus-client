import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, ImageIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { isRichEmpty, sanitizeRichText } from "@/lib/rich-text";
import { Curriculum } from "@/components/learn/curriculum";
import { ProgressBar } from "@/components/learn/progress-bar";
import { FullPageSpinner } from "@/components/ui/spinner";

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

function duration(min) {
  if (!min) return null;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

async function Outline({ params }) {
  const { courseId } = await params;
  const data = await load(courseId);
  if (!data) notFound();
  const { course, sections, total, doneCount, next } = data;
  const started = doneCount > 0;
  const finished = total > 0 && doneCount === total;
  const hasAbout = course.description && !isRichEmpty(course.description);
  const facts = [
    `${sections.length} ${sections.length === 1 ? "section" : "sections"}`,
    `${total} ${total === 1 ? "lesson" : "lessons"}`,
    duration(course.durationMin),
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My courses
      </Link>

      <header className="mt-5 grid gap-6 border-b border-slate-200 pb-8 md:grid-cols-[minmax(0,1fr)_18rem] md:items-start">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-[34px]">{course.title}</h1>
          <p className="mt-2 text-slate-600">By {course.creator.displayName}</p>
          <p className="mt-1 text-sm text-slate-500">{facts.join(" · ")}</p>

          <div className="mt-6 max-w-sm">
            <ProgressBar done={doneCount} total={total} />
          </div>

          <div className="mt-6">
            {next ? (
              <Link
                href={`/learn/${course.id}/${next.id}`}
                className="inline-flex h-11 items-center rounded-lg bg-brand-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
              >
                {started ? "Continue learning" : "Start learning"}
              </Link>
            ) : finished ? (
              <p className="inline-flex items-center gap-2 text-sm font-medium text-green-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden /> You have completed this course. Well done!
              </p>
            ) : total === 0 ? (
              <p className="text-sm text-slate-500">The creator is still adding lessons.</p>
            ) : (
              <p className="text-sm text-slate-500">More lessons open soon. See the schedule below.</p>
            )}
          </div>
        </div>

        <div className="hidden md:block">
          <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {course.thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400">
                <ImageIcon className="h-8 w-8" aria-hidden />
              </div>
            )}
          </div>
        </div>
      </header>

      <div className={`mt-8 grid items-start gap-10 ${hasAbout ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : ""}`}>
        <section aria-label="Course content" className="min-w-0">
          <h2 className="mb-4 text-xl font-semibold text-slate-900">Course content</h2>
          <Curriculum courseId={course.id} sections={sections} />
        </section>

        {hasAbout && (
          <aside aria-label="About this course">
            <h2 className="mb-4 text-xl font-semibold text-slate-900">About this course</h2>
            <div className="rich-text break-words text-sm leading-relaxed text-slate-700" dangerouslySetInnerHTML={{ __html: sanitizeRichText(course.description) }} />
          </aside>
        )}
      </div>
    </div>
  );
}

export default function CoursePage({ params }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Outline params={params} />
    </Suspense>
  );
}
