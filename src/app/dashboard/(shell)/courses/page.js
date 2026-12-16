import Link from "next/link";
import { Archive, BookOpen, ImageIcon, Layers, PlayCircle, Plus, Search, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatDuration } from "@/lib/courses";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { CreateCourseButton } from "@/components/courses/create-course-dialog";
import { CourseMenu } from "@/components/courses/course-row-actions";
import { cn } from "@/lib/utils";
import { SoftForm } from "@/components/soft-form";

export const metadata = { title: "Courses" };

const STATUS = {
  PUBLISHED: { label: "Published", variant: "default" },
  DRAFT: { label: "Draft", variant: "secondary" },
  ARCHIVED: { label: "Archived", variant: "outline" },
};

export default async function CoursesPage({ searchParams }) {
  const { creator } = await requireModule("courses", "/dashboard/courses");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const openDialog = sp.new === "1";

  const [courses, totalCourses, offers] = await Promise.all([
    db.course.findMany({
      where: {
        creatorId: creator.id,
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      include: {
        modules: { select: { _count: { select: { lessons: true } } } },
        _count: { select: { enrollments: true } },
      },
    }),
    db.course.count({ where: { creatorId: creator.id } }),
    db.offer.findMany({
      where: { creatorId: creator.id, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, status: true },
    }),
  ]);

  const hasOffers = offers.length > 0;

  if (!hasOffers || totalCourses === 0) {
    return (
      <div className="mx-auto max-w-7xl">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        <div className="mt-6">
          {!hasOffers ? (
            <EmptyState
              icon={Archive}
              title="No offer, no course"
              description="Create your first offer to start hosting courses. An offer holds the price and the sales page, and courses are linked to it."
              action={
                <Link href="/dashboard/offers/new" className={buttonVariants({ size: "lg" })}>
                  <Plus aria-hidden /> Create offer
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={BookOpen}
              title="Create your first course"
              description="Add a working title and link it to an offer. Then build sections and lessons."
              action={<CreateCourseButton offers={offers} defaultOpen={openDialog} />}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-4 pt-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
          <p className="mt-1 text-sm text-muted-foreground">Build your lessons and manage what students see.</p>
        </div>
        <CreateCourseButton offers={offers} defaultOpen={openDialog} />
      </div>

      <SoftForm key={q} action="/dashboard/courses" role="search" className="relative px-6 pb-5">
        <Search className="pointer-events-none absolute left-10 top-6 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search by course title or description"
          aria-label="Search courses"
          className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
        />
      </SoftForm>

      {courses.length === 0 ? (
        <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
          No courses match your search.{" "}
          <Link href="/dashboard/courses" className="font-medium text-brand-600 hover:underline">
            Clear search
          </Link>
        </p>
      ) : (
        <ul className="grid gap-5 border-t border-border p-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => {
            const lessons = c.modules.reduce((n, m) => n + m._count.lessons, 0);
            const duration = formatDuration(c.durationMin);
            return (
              <li key={c.id} className="flex flex-col rounded-2xl border border-border bg-background p-3">
                <Link href={`/dashboard/courses/${c.id}`} className="block" tabIndex={-1} aria-hidden>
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
                  <Badge variant={STATUS[c.status].variant}>{STATUS[c.status].label}</Badge>
                </div>
                <h2 className="mt-1 line-clamp-2 break-words px-1 text-lg font-semibold leading-snug">{c.title}</h2>
                <p className="mt-0.5 px-1 text-sm text-muted-foreground">
                  {creator.displayName}
                  {duration ? ` · ${duration}` : ""}
                </p>
                <ul className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 whitespace-nowrap px-1 text-[13px] text-slate-600">
                  {[
                    [Layers, `${c.modules.length} ${c.modules.length === 1 ? "section" : "sections"}`],
                    [PlayCircle, `${lessons} ${lessons === 1 ? "lesson" : "lessons"}`],
                    [Users, `${c._count.enrollments} ${c._count.enrollments === 1 ? "student" : "students"}`],
                  ].map(([Icon, text]) => (
                    <li key={text} className="flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                      {text}
                    </li>
                  ))}
                </ul>
                <div className="flex-1" />
                <div className="mt-4 flex gap-2">
                  <Link
                    href={`/dashboard/courses/${c.id}`}
                    className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-10 flex-1")}
                  >
                    Edit course
                  </Link>
                  <CourseMenu
                    id={c.id}
                    title={c.title}
                    status={c.status}
                    canDelete={c.status === "DRAFT" && c._count.enrollments === 0}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
