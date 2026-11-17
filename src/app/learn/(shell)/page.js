import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, ImageIcon, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { FullPageSpinner } from "@/components/ui/spinner";
import { ProgressBar } from "@/components/learn/progress-bar";
import { cn } from "@/lib/utils";

export const metadata = { title: "My courses" };

async function Courses({ searchParams }) {
  await connection(); // the session is per request
  const user = await requireUser("/learn");
  const sp = await searchParams;
  const q = typeof sp?.q === "string" ? sp.q.trim().slice(0, 80) : "";

  const enrollments = await db.enrollment.findMany({
    where: {
      userId: user.id,
      course: {
        status: "PUBLISHED",
        ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { creator: { displayName: { contains: q, mode: "insensitive" } } }] } : {}),
      },
    },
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
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>

      <form action="/learn" role="search" className="relative mt-6 md:hidden">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search my courses"
          aria-label="Search courses"
          className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
        />
      </form>

      {enrollments.length === 0 ? (
        <div className="mt-6">
          {q ? (
            <p className="rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted-foreground">
              No courses match &ldquo;{q}&rdquo;.{" "}
              <Link href="/learn" className="font-medium text-brand-600 hover:underline">
                Clear search
              </Link>
            </p>
          ) : (
            <EmptyState icon={BookOpen} title="No courses yet" description="When you buy or get access to a course, it will show up here." />
          )}
        </div>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {enrollments.map(({ id, course }) => {
            const ids = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
            const lessons = ids.length;
            const done = ids.filter((lessonId) => doneIds.has(lessonId)).length;
            return (
              <li key={id} className="flex flex-col rounded-2xl border border-border bg-background p-3">
                <Link href={`/learn/${course.id}`} className="block" tabIndex={-1} aria-hidden>
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-muted">
                    {course.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground">
                        <ImageIcon className="h-8 w-8" aria-hidden />
                      </div>
                    )}
                  </div>
                </Link>
                <h2 className="mt-3 break-words text-lg font-semibold leading-snug">{course.title}</h2>
                <p className="text-sm text-muted-foreground">{course.creator.displayName}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {course.modules.length} {course.modules.length === 1 ? "section" : "sections"} · {lessons}{" "}
                  {lessons === 1 ? "lesson" : "lessons"}
                </p>
                <div className="mt-3">
                  <ProgressBar done={done} total={lessons} />
                </div>
                <div className="mt-4 flex gap-2">
                  <Link
                    href={`/learn/${course.id}`}
                    className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-10 flex-1")}
                  >
                    {done > 0 && done < lessons ? "Continue" : "Open course"}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function Learn({ searchParams }) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Courses searchParams={searchParams} />
    </Suspense>
  );
}
