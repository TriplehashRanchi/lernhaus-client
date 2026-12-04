import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, ImageIcon, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { formatDuration } from "@/lib/courses";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { CourseGridSkeleton } from "@/components/ui/page-skeletons";
import { cn } from "@/lib/utils";

export const metadata = { title: "My courses" };

// Same page as the creator's Courses page: heading, search, filter chips, a grid of cards.
const stateLabel = { "not-started": "Not started", "in-progress": "In progress", completed: "Completed" };
const stateVariant = { "not-started": "secondary", "in-progress": "default", completed: "outline" };
const FILTERS = [
  { value: "", label: "All" },
  { value: "in-progress", label: "In progress" },
  { value: "not-started", label: "Not started" },
  { value: "completed", label: "Completed" },
];

async function Courses({ searchParams }) {
  await connection(); // the session is per request
  const user = await requireStudent("/learn");
  const sp = await searchParams;
  const q = typeof sp?.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const status = FILTERS.some((f) => f.value && f.value === sp?.status) ? sp.status : "";

  const enrollments = await db.enrollment.findMany({
    where: {
      userId: user.id,
      course: {
        status: "PUBLISHED",
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
                { creator: { displayName: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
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

  const all = enrollments.map(({ id, course }) => {
    const ids = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const done = ids.filter((lessonId) => doneIds.has(lessonId)).length;
    const state = ids.length > 0 && done === ids.length ? "completed" : done > 0 ? "in-progress" : "not-started";
    return { id, course, lessons: ids.length, done, state, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 };
  });
  const cards = status ? all.filter((c) => c.state === status) : all;

  // Whether the student has any course at all, ignoring the search and the filter.
  const hasAny = q || status ? (await db.enrollment.count({ where: { userId: user.id, course: { status: "PUBLISHED" } } })) > 0 : all.length > 0;

  const filterHref = (value) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (value) p.set("status", value);
    return `/learn${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
      </div>

      {!hasAny ? (
        <div className="mt-6">
          <EmptyState icon={BookOpen} title="No courses yet" description="When you buy or get access to a course, it will show up here." />
        </div>
      ) : (
        <>
          <form action="/learn" role="search" className="relative mt-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by course title or creator"
              aria-label="Filter courses"
              className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
            />
            {status && <input type="hidden" name="status" value={status} />}
          </form>

          <nav aria-label="Filter by progress" className="mt-3 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Link
                key={f.value}
                href={filterHref(f.value)}
                aria-current={status === f.value ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-sm transition",
                  status === f.value
                    ? "border-brand-600 bg-brand-50 font-medium text-brand-700"
                    : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {f.label}
              </Link>
            ))}
          </nav>

          {cards.length === 0 ? (
            <p className="mt-8 rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted-foreground">
              No courses match your filters.{" "}
              <Link href="/learn" className="font-medium text-brand-600 hover:underline">
                Clear filters
              </Link>
            </p>
          ) : (
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map(({ id, course: c, lessons, done, state, pct }) => {
                const duration = formatDuration(c.durationMin);
                return (
                  <li key={id} className="flex flex-col rounded-2xl border border-border bg-background p-3">
                    <Link href={`/learn/${c.id}`} className="block" tabIndex={-1} aria-hidden>
                      <div className="aspect-video w-full overflow-hidden rounded-xl bg-muted">
                        {c.thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.thumbnail} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted-foreground">
                            <ImageIcon className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                    </Link>
                    <div className="mt-2 flex justify-end">
                      <Badge variant={stateVariant[state]}>{stateLabel[state]}</Badge>
                    </div>
                    <h2 className="mt-1 break-words text-lg font-semibold leading-snug">{c.title}</h2>
                    <p className="text-sm text-muted-foreground">{c.creator.displayName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {c.modules.length} {c.modules.length === 1 ? "section" : "sections"} · {lessons} {lessons === 1 ? "lesson" : "lessons"}
                      {duration ? ` · ${duration}` : ""} · {done} of {lessons} done ({pct}%)
                    </p>
                    <div className="mt-4 flex gap-2">
                      <Link href={`/learn/${c.id}`} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-10 flex-1")}>
                        {state === "in-progress" ? "Continue" : "Open course"}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default function Learn({ searchParams }) {
  return (
    <Suspense fallback={<CourseGridSkeleton />}>
      <Courses searchParams={searchParams} />
    </Suspense>
  );
}
