import Link from "next/link";
import { BookOpen, ImageIcon, Plus, Search, Tag } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { formatDuration } from "@/lib/courses";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { CreateCourseButton } from "@/components/courses/create-course-dialog";
import { CourseMenu } from "@/components/courses/course-row-actions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Courses" };

const statusLabel = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" };
const statusVariant = { DRAFT: "secondary", PUBLISHED: "default", ARCHIVED: "outline" };
const FILTERS = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Drafts" },
  { value: "PUBLISHED", label: "Published" },
  { value: "ARCHIVED", label: "Archived" },
];

export default async function CoursesPage({ searchParams }) {
  const { creator } = await requireCreator("/dashboard/courses");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const status = FILTERS.some((f) => f.value && f.value === sp.status) ? sp.status : "";
  const openDialog = sp.new === "1";

  const [courses, totalCourses, offers] = await Promise.all([
    db.course.findMany({
      where: {
        creatorId: creator.id,
        ...(status ? { status } : {}),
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
  const filterHref = (value) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (value) p.set("status", value);
    return `/dashboard/courses${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        {hasOffers && totalCourses > 0 && <CreateCourseButton offers={offers} defaultOpen={openDialog} />}
      </div>

      {!hasOffers ? (
        <div className="mt-6">
          <EmptyState
            icon={Tag}
            title="No offer, no course"
            description="Create your first offer to start hosting courses. An offer holds the price and the sales page, and courses are linked to it."
            action={
              <Link href="/dashboard/offers/new" className={buttonVariants({ size: "lg" })}>
                <Plus aria-hidden /> Create offer
              </Link>
            }
          />
        </div>
      ) : totalCourses === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={BookOpen}
            title="Create your first course"
            description="Add a working title and link it to an offer. Then build sections and lessons."
            action={<CreateCourseButton offers={offers} defaultOpen={openDialog} />}
          />
        </div>
      ) : (
        <>
          <form action="/dashboard/courses" role="search" className="relative mt-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by course title or description"
              aria-label="Filter courses"
              className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
            />
            {status && <input type="hidden" name="status" value={status} />}
          </form>

          <nav aria-label="Filter by status" className="mt-3 flex flex-wrap gap-2">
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

          {courses.length === 0 ? (
            <p className="mt-8 rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center text-sm text-muted-foreground">
              No courses match your filters.{" "}
              <Link href="/dashboard/courses" className="font-medium text-brand-600 hover:underline">
                Clear filters
              </Link>
            </p>
          ) : (
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                      <Badge variant={statusVariant[c.status]}>{statusLabel[c.status]}</Badge>
                    </div>
                    <h2 className="mt-1 break-words text-lg font-semibold leading-snug">{c.title}</h2>
                    <p className="text-sm text-muted-foreground">{creator.displayName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {c.modules.length} {c.modules.length === 1 ? "section" : "sections"} · {lessons}{" "}
                      {lessons === 1 ? "lesson" : "lessons"}
                      {duration ? ` · ${duration}` : ""} · {c._count.enrollments}{" "}
                      {c._count.enrollments === 1 ? "student" : "students"}
                    </p>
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
        </>
      )}
    </div>
  );
}
