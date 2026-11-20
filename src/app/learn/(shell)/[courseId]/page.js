import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, Award, Clock, ImageIcon, Layers, PlayCircle, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { requireLearner } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";
import { isRichEmpty, sanitizeRichText } from "@/lib/rich-text";
import { Curriculum } from "@/components/learn/curriculum";
import { ProgressBar } from "@/components/learn/progress-bar";
import { CopyLinkButton } from "@/components/certificates/copy-link-button";
import { FullPageSpinner } from "@/components/ui/spinner";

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

function Stat({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/20">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {children}
    </span>
  );
}

async function Outline({ params }) {
  const { courseId } = await params;
  const [data, certificate] = await Promise.all([load(courseId), loadCertificate(courseId)]);
  if (!data) notFound();
  const { course, sections, total, doneCount, next } = data;
  const started = doneCount > 0;
  const finished = total > 0 && doneCount === total;
  const hasAbout = course.description && !isRichEmpty(course.description);

  const cta = "inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-base font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50";

  return (
    <div className="mx-auto max-w-6xl">
      <section aria-label="Course overview" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-lg sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <h1 className="break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{course.title}</h1>
            <p className="mt-2 text-sm text-white/80">By {course.creator.displayName}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <Stat icon={Layers}>
                {sections.length} {sections.length === 1 ? "section" : "sections"} · {total} {total === 1 ? "lesson" : "lessons"}
              </Stat>
              {course.durationMin ? <Stat icon={Clock}>{course.durationMin} min</Stat> : null}
            </div>

            <div className="mt-6 max-w-md">
              <ProgressBar done={doneCount} total={total} tone="light" />
            </div>

            <div className="mt-6">
              {next ? (
                <Link href={`/learn/${course.id}/${next.id}`} className={cta}>
                  {started ? "Continue learning" : "Start learning"} <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
              ) : finished ? (
                <p className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-semibold ring-1 ring-white/25">
                  <Trophy className="h-5 w-5" aria-hidden /> You have completed this course. Well done!
                </p>
              ) : total === 0 ? (
                <p className="text-sm text-white/85">The creator is still adding lessons.</p>
              ) : (
                <p className="text-sm text-white/85">More lessons open soon. See the schedule below.</p>
              )}
            </div>
          </div>

          <div className="hidden overflow-hidden rounded-2xl bg-white/10 shadow-xl ring-1 ring-white/25 lg:block">
            <div className="aspect-video w-full">
              {course.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-white/70">
                  <ImageIcon className="h-10 w-10" aria-hidden />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* The certificate stays valid, but the card is only shown while every lesson is complete. */}
      {certificate && !certificate.revokedAt && finished && (
        <section aria-label="Your certificate" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white">
              <Award className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Your certificate is ready</h2>
              <p className="text-sm text-slate-600">Download it, or share the link to show you finished this course.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/certificates/${certificate.code}`} className="inline-flex h-11 items-center rounded-xl bg-brand-600 px-5 text-base font-semibold text-white hover:bg-brand-700">
              View and download
            </Link>
            <CopyLinkButton path={`/certificates/${certificate.code}`} />
          </div>
        </section>
      )}

      <div className={`course-content-grid mt-8 grid items-start gap-6 ${hasAbout ? "" : "no-about"}`}>
        <section aria-label="Course content" className="min-w-0">
          <h2 className="mb-4 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
            <PlayCircle className="h-5 w-5 text-brand-600" aria-hidden /> Course content
          </h2>
          <Curriculum courseId={course.id} sections={sections} />
        </section>

        {hasAbout && (
          <aside aria-label="About this course" className="rounded-2xl border border-border bg-background p-5 shadow-sm lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold">About this course</h2>
            <div className="rich-text mt-3 break-words text-sm" dangerouslySetInnerHTML={{ __html: sanitizeRichText(course.description) }} />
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
