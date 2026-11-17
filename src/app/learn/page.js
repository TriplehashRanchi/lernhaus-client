import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, ImageIcon } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { FullPageSpinner } from "@/components/ui/spinner";
import { ProgressBar } from "@/components/learn/progress-bar";
import { cn } from "@/lib/utils";

export const metadata = { title: "My courses" };

async function Courses() {
  await connection(); // the session is per request
  const user = await requireUser("/learn");
  const enrollments = await db.enrollment.findMany({
    where: { userId: user.id, course: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: {
      course: {
        include: {
          creator: { select: { displayName: true } },
          modules: { select: { lessons: { select: { id: true } } } },
        },
      },
    },
  });
  const finished = await db.lessonProgress.findMany({ where: { userId: user.id }, select: { lessonId: true } });
  const doneIds = new Set(finished.map((r) => r.lessonId));

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">My courses</h1>
      <p className="mt-1 text-muted-foreground">Signed in as {user.email}.</p>

      {enrollments.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={BookOpen}
            title="No courses yet"
            description="When you buy or get access to a course, it will show up here."
          />
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {enrollments.map(({ id, course }) => {
            const ids = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
            const lessons = ids.length;
            const done = ids.filter((id) => doneIds.has(id)).length;
            return (
              <li key={id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
                <div className="aspect-video w-full bg-muted">
                  {course.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <ImageIcon className="h-8 w-8" aria-hidden />
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="break-words text-lg font-semibold leading-snug">{course.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{course.creator.displayName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {course.modules.length} {course.modules.length === 1 ? "section" : "sections"} · {lessons}{" "}
                    {lessons === 1 ? "lesson" : "lessons"}
                  </p>
                  <div className="mt-3">
                    <ProgressBar done={done} total={lessons} />
                  </div>
                  <Link
                    href={`/learn/${course.id}`}
                    className={cn(buttonVariants({ size: "lg" }), "mt-4 h-10 justify-center font-semibold")}
                  >
                    {done > 0 && done < lessons ? "Continue" : "Open course"}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

export default function Learn() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Courses />
    </Suspense>
  );
}
