import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, FileText, Headphones, ImageIcon, Link2, Play } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { sanitizeRichText } from "@/lib/rich-text";
import { FullPageSpinner } from "@/components/ui/spinner";

const lessonIcon = { VIDEO: Play, TEXT: FileText, LINK: Link2, AUDIO: Headphones, IMAGE: ImageIcon, PDF: FileText };

async function loadCourse(courseId) {
  await connection();
  const user = await requireUser(`/learn/${courseId}`);
  // Access check: an enrollment must exist. Anything else looks like a missing page.
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId } },
    include: {
      course: {
        include: {
          creator: { select: { displayName: true } },
          modules: {
            orderBy: { position: "asc" },
            include: {
              lessons: { orderBy: { position: "asc" }, select: { id: true, title: true, type: true, isFreePreview: true } },
            },
          },
        },
      },
    },
  });
  if (!enrollment || enrollment.course.status !== "PUBLISHED") return null;
  return enrollment.course;
}

export async function generateMetadata({ params }) {
  const { courseId } = await params;
  const course = await loadCourse(courseId);
  return { title: course ? course.title : "Course", robots: { index: false } };
}

async function Outline({ params }) {
  const { courseId } = await params;
  const course = await loadCourse(courseId);
  if (!course) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden /> My courses
      </Link>
      <h1 className="mt-4 break-words text-3xl font-semibold tracking-tight">{course.title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">By {course.creator.displayName}</p>

      {course.description && (
        <div
          className="rich-text mt-6 break-words"
          dangerouslySetInnerHTML={{ __html: sanitizeRichText(course.description) }}
        />
      )}

      <p role="note" className="mt-8 rounded-xl bg-sky-50 px-4 py-3 text-sm text-slate-800">
        You have access to this course. The lesson player, with progress tracking, is coming next.
      </p>

      <div className="mt-6 space-y-4">
        {course.modules.map((m, i) => (
          <section key={m.id} aria-label={m.title} className="rounded-2xl border border-border bg-background">
            <h2 className="border-b border-border px-5 py-4 font-semibold">
              Section {i + 1}: {m.title}
            </h2>
            <ul className="divide-y divide-border">
              {m.lessons.map((l) => {
                const Icon = lessonIcon[l.type] ?? FileText;
                return (
                  <li key={l.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                    <span className="min-w-0 flex-1 break-words">{l.title}</span>
                  </li>
                );
              })}
              {m.lessons.length === 0 && <li className="px-5 py-3 text-sm text-muted-foreground">No lessons yet.</li>}
            </ul>
          </section>
        ))}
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
