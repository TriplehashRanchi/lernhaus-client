import Link from "next/link";
import { ChevronsUpDown, Filter, Search, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/dashboard/pager";
import { cn } from "@/lib/utils";
import { SoftForm } from "@/components/soft-form";

export const metadata = { title: "Students" };

const PAGE_SIZE = 25;
const SORTS = ["joined", "progress", "name"];
// An MVP-sized safety limit. Searching, sorting and paging happen in memory over at most this
// many enrollments; a creator with more students than this needs database-side paging.
const MAX_ROWS = 5000;

const one = (v) => (typeof v === "string" ? v : "");

export default async function StudentsPage({ searchParams }) {
  const { creator } = await requireModule("students", "/dashboard/students");
  const sp = await searchParams;

  const q = one(sp.q).trim().slice(0, 100);
  const sort = SORTS.includes(sp.sort) ? sp.sort : "joined";
  const dir = sp.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);

  const courses = await db.course.findMany({
    where: { creatorId: creator.id },
    orderBy: { title: "asc" },
    select: { id: true, title: true },
  });
  const courseId = courses.some((c) => c.id === sp.course) ? sp.course : "";

  const enrollments = await db.enrollment.findMany({
    where: {
      course: { creatorId: creator.id },
      ...(courseId ? { courseId } : {}),
      ...(q ? { user: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      course: { select: { id: true, title: true } },
    },
  });

  // Progress: how many of a course's lessons each student has completed.
  const lessons = await db.lesson.findMany({
    where: { module: { course: { creatorId: creator.id, ...(courseId ? { id: courseId } : {}) } } },
    select: { id: true, module: { select: { courseId: true } } },
  });
  const courseOfLesson = new Map(lessons.map((l) => [l.id, l.module.courseId]));
  const lessonCount = new Map();
  for (const l of lessons) lessonCount.set(l.module.courseId, (lessonCount.get(l.module.courseId) ?? 0) + 1);
  const userIds = [...new Set(enrollments.map((e) => e.userId))];
  const done = userIds.length
    ? await db.lessonProgress.findMany({ where: { userId: { in: userIds }, lessonId: { in: lessons.map((l) => l.id) } }, select: { userId: true, lessonId: true } })
    : [];
  const doneCount = new Map();
  for (const d of done) {
    const key = `${d.userId}:${courseOfLesson.get(d.lessonId)}`;
    doneCount.set(key, (doneCount.get(key) ?? 0) + 1);
  }

  const all = enrollments.map((e) => {
    const total = lessonCount.get(e.courseId) ?? 0;
    const n = doneCount.get(`${e.userId}:${e.courseId}`) ?? 0;
    return { ...e, total, n, pct: total ? Math.round((n / total) * 100) : 0 };
  });
  const sign = dir === "asc" ? 1 : -1;
  all.sort((a, b) => {
    if (sort === "progress") return sign * (a.pct - b.pct || a.n - b.n);
    if (sort === "name") return sign * String(a.user.name || a.user.email).localeCompare(String(b.user.name || b.user.email));
    return sign * (a.createdAt.getTime() - b.createdAt.getTime());
  });

  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const uniqueStudents = new Set(all.map((e) => e.userId)).size;
  const completed = all.filter((e) => e.total > 0 && e.n === e.total).length;

  const state = { q, course: courseId, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" };
  const href = (changes = {}) => {
    const merged = { ...state, ...changes };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v !== "" && v != null) params.set(k, String(v));
    return `/dashboard/students${params.size ? `?${params}` : ""}`;
  };
  const sortHref = (key) => href({ sort: key, dir: sort === key && dir === "asc" ? "desc" : "asc", page: "" });
  const filtered = Boolean(q || courseId);

  if (!filtered && all.length === 0) {
    return (
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
        <div className="mt-6">
          <EmptyState icon={Users} title="No students yet" description="Students who buy or join your courses will appear here with their progress." />
        </div>
      </div>
    );
  }

  const sortLink = (k, label) => (
    <Link
      href={sortHref(k)}
      aria-label={`Sort by ${label}`}
      className={cn("inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900", sort === k && "text-brand-600")}
    >
      <ChevronsUpDown className="h-4 w-4" aria-hidden />
    </Link>
  );
  const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Students</h1>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        {[
          ["Students", uniqueStudents],
          ["Enrollments", all.length],
          ["Completed a course", completed],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-border bg-background p-5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-3xl font-semibold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <SoftForm key={q} action="/dashboard/students" role="search" className="relative px-6 pb-5 pt-6">
          <Search className="pointer-events-none absolute left-10 top-[2.65rem] h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by name, email or phone"
            aria-label="Search students"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
          {Object.entries({ course: courseId, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" })
            .filter(([, v]) => v !== "")
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
        </SoftForm>

        {rows.length === 0 ? (
          <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
            No students match your filters.{" "}
            <Link href="/dashboard/students" className="font-medium text-brand-600 hover:underline">
              Clear filters
            </Link>
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">
                    <span className="flex items-center gap-1">
                      Student
                      {sortLink("name", "name")}
                    </span>
                  </th>
                  <th scope="col" className={divider}>
                    <span className="flex items-center gap-1">
                      Course
                      <details key={`course-${courseId}`} className="relative">
                        <summary
                          aria-label="Filter by course"
                          className={cn(
                            "flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900 [&::-webkit-details-marker]:hidden",
                            courseId && "text-brand-600"
                          )}
                        >
                          <Filter className="h-4 w-4" aria-hidden />
                        </summary>
                        <ul className="absolute left-0 top-full z-20 mt-2 max-h-72 w-64 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-sm font-normal shadow-lg">
                          <li>
                            <Link href={href({ course: "", page: "" })} className={cn("block rounded-lg px-3 py-2 hover:bg-muted", !courseId && "bg-brand-50 font-semibold text-brand-700")}>
                              All courses
                            </Link>
                          </li>
                          {courses.map((c) => (
                            <li key={c.id}>
                              <Link href={href({ course: c.id, page: "" })} className={cn("block rounded-lg px-3 py-2 hover:bg-muted", courseId === c.id && "bg-brand-50 font-semibold text-brand-700")}>
                                {c.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </span>
                  </th>
                  <th scope="col" className={divider}>
                    <span className="flex items-center gap-1">
                      Joined
                      {sortLink("joined", "joined date")}
                    </span>
                  </th>
                  <th scope="col" className={divider}>
                    <span className="flex items-center gap-1">
                      Progress
                      {sortLink("progress", "progress")}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id} className="border-b border-border last:border-0">
                    <td className="max-w-xs px-6 py-4 align-middle">
                      <p className="break-words font-semibold">{e.user.name || "—"}</p>
                      <p className="break-all text-muted-foreground">{e.user.email}</p>
                      {e.user.phone && <p className="text-muted-foreground">{e.user.phone}</p>}
                    </td>
                    <td data-label="Course" className="max-w-xs px-4 py-4 align-middle">
                      <span className="break-words">{e.course.title}</span>
                    </td>
                    <td data-label="Joined" className="whitespace-nowrap px-4 py-4 align-middle">{formatDate(e.createdAt)}</td>
                    <td data-label="Progress" className="px-4 py-4 align-middle">
                      <div className="w-44">
                        <div role="progressbar" aria-label={`Progress of ${e.user.name || e.user.email}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={e.pct} className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${e.pct}%` }} />
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {e.n} of {e.total} {e.total === 1 ? "lesson" : "lessons"} · {e.pct}%
                        </p>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pager page={current} pages={pages} total={all.length} pageSize={PAGE_SIZE} hrefFor={(n) => href({ page: n > 1 ? n : "" })} />
      </div>
    </div>
  );
}
