import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { BookOpen, CircleCheck, ImageIcon, Layers, PlayCircle, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { formatDuration } from "@/lib/courses";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import Loading from "./loading";
import { cn } from "@/lib/utils";
import { SoftForm } from "@/components/soft-form";

export const metadata = { title: "My courses" };

// Same page as the creator's Courses page: one panel with a heading, search and a grid of cards.
const stateLabel = { "not-started": "Not started", "in-progress": "In progress", completed: "Completed" };
const stateVariant = { "not-started": "secondary", "in-progress": "default", completed: "outline" };

async function Courses({ searchParams }) {
  await connection(); // the session is per request
  const user = await requireStudent("/learn");
  const sp = await searchParams;
  const q = typeof sp?.q === "string" ? sp.q.trim().slice(0, 100) : "";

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

  const cards = enrollments.map(({ id, course }) => {
    const ids = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const done = ids.filter((lessonId) => doneIds.has(lessonId)).length;
    const state = ids.length > 0 && done === ids.length ? "completed" : done > 0 ? "in-progress" : "not-started";
    return { id, course, lessons: ids.length, state, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 };
  });
  // Whether the student has any course at all, ignoring the search.
  const hasAny = q ? (await db.enrollment.count({ where: { userId: user.id, course: { status: "PUBLISHED" } } })) > 0 : cards.length > 0;

  if (!hasAny) {
    return (
      <div className="mx-auto max-w-7xl">
        <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
        <div className="mt-6">
          <EmptyState icon={BookOpen} title="No courses yet" description="When you buy or get access to a course, it will show up here." />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <div className="pb-3 sm:px-6 sm:pb-4 sm:pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">My courses</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pick up where you left off.</p>
      </div>

      <SoftForm key={q} action="/learn" role="search" className="relative pb-4 sm:px-6 sm:pb-5">
        <Search className="pointer-events-none absolute left-4 top-6 sm:left-10 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search by course title or creator"
          aria-label="Search courses"
          className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
        />
      </SoftForm>

      {cards.length === 0 ? (
        <p className="border-border py-8 text-center sm:border-t sm:px-6 sm:py-12 text-sm text-muted-foreground">
          No courses match your search.{" "}
          <Link href="/learn" className="font-medium text-brand-600 hover:underline">
            Clear search
          </Link>
        </p>
      ) : (
        <ul className="grid gap-3 border-border sm:gap-5 sm:border-t sm:p-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ id, course: c, lessons, state, pct }) => {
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
                <h2 className="mt-1 line-clamp-2 break-words px-1 text-lg font-semibold leading-snug">{c.title}</h2>
                <p className="mt-0.5 px-1 text-sm text-muted-foreground">
                  {c.creator.displayName}
                  {duration ? ` · ${duration}` : ""}
                </p>
                <ul className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 whitespace-nowrap px-1 text-[13px] text-slate-600">
                  {[
                    [Layers, `${c.modules.length} ${c.modules.length === 1 ? "section" : "sections"}`],
                    [PlayCircle, `${lessons} ${lessons === 1 ? "lesson" : "lessons"}`],
                    [CircleCheck, `${pct}% done`],
                  ].map(([Icon, text]) => (
                    <li key={text} className="flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                      {text}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex gap-2 pt-4">
                  <Link href={`/learn/${c.id}`} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-10 flex-1")}>
                    {state === "in-progress" ? "Continue" : "Open course"}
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
    <Suspense fallback={<Loading />}>
      <Courses searchParams={searchParams} />
    </Suspense>
  );
}
