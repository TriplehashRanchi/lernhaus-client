import Link from "next/link";
import { ChevronsUpDown, Filter, Search, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/dashboard/pager";
import { cn } from "@/lib/utils";
import { SoftForm } from "@/components/soft-form";
import { StudentDetails } from "@/components/students/student-details";
import { AddStudent } from "@/components/students/add-student";
import { DeleteStudent } from "@/components/students/delete-student";
import { GiveOffers } from "@/components/students/give-offers";
import { BulkBar, HeaderCheck, RowCheck, StudentSelection } from "@/components/students/student-selection";

export const metadata = { title: "Students" };

const PAGE_SIZE = 25;
const SORTS = ["joined", "name"];
// An MVP-sized safety limit. Searching, sorting and paging happen in memory over at most this
// many enrollments; a creator with more students than this needs database-side paging.
const MAX_ROWS = 5000;

// The Actions column stays in view while the table scrolls sideways (same as the Leads table).
const stuck = "md:sticky md:right-0 md:bg-background md:before:pointer-events-none md:before:absolute md:before:inset-y-0 md:before:-left-4 md:before:w-4 md:before:bg-gradient-to-r md:before:from-transparent md:before:to-slate-900/[0.06]";

const one = (v) => (typeof v === "string" ? v : "");

export default async function StudentsPage({ searchParams }) {
  const { creator } = await requireModule("students", "/dashboard/students");
  const sp = await searchParams;

  const q = one(sp.q).trim().slice(0, 100);
  const sort = SORTS.includes(sp.sort) ? sp.sort : "joined";
  const dir = sp.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);

  const offers = await db.offer.findMany({
    where: { creatorId: creator.id },
    orderBy: { title: "asc" },
    select: { id: true, title: true },
  });
  const giveOffers = creator.isDemo ? [] : await db.offer.findMany({ where: { creatorId: creator.id, status: "PUBLISHED", items: { some: { course: { status: "PUBLISHED" } } } }, orderBy: { title: "asc" }, select: { id: true, title: true } });
  const offerId = offers.some((o) => o.id === sp.offer) ? sp.offer : "";

  const enrollments = await db.enrollment.findMany({
    where: {
      course: { creatorId: creator.id },
      ...(offerId ? { order: { offerId } } : {}),
      ...(q ? { user: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: MAX_ROWS,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      order: { select: { offer: { select: { id: true, title: true, priceInr: true } } } },
    },
  });

  // Progress: how many of a course's lessons each student has completed.
  const lessons = await db.lesson.findMany({
    where: { module: { course: { creatorId: creator.id } } },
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

  // One row per student: the offers they bought, when they first joined and their progress over all their courses.
  const students = new Map();
  const finished = new Set(); // students who finished at least one course
  const byHand = new Set(); // students given a course by the coach, with no order
  for (const e of enrollments) {
    const total = lessonCount.get(e.courseId) ?? 0;
    const n = doneCount.get(`${e.userId}:${e.courseId}`) ?? 0;
    if (total > 0 && n === total) finished.add(e.userId);
    const s = students.get(e.userId) ?? { id: e.userId, user: e.user, createdAt: e.createdAt, offer: null, byHand: false, courses: 0, total: 0, n: 0 };
    if (e.createdAt < s.createdAt) s.createdAt = e.createdAt;
    if (!e.orderId) (byHand.add(e.userId), (s.byHand = true));
    const offer = e.order?.offer;
    // The table shows the offer with the highest price (the first one bought, if prices are equal).
    if (offer && (!s.offer || offer.priceInr > s.offer.priceInr)) s.offer = offer;
    s.courses++;
    s.total += total;
    s.n += n;
    students.set(e.userId, s);
  }
  const all = [...students.values()].map((s) => ({ ...s, pct: s.total ? Math.round((s.n / s.total) * 100) : 0 }));
  const sign = dir === "asc" ? 1 : -1;
  all.sort((a, b) => {
    if (sort === "name") return sign * String(a.user.name || a.user.email).localeCompare(String(b.user.name || b.user.email));
    return sign * (a.createdAt.getTime() - b.createdAt.getTime());
  });

  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = all.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const uniqueStudents = all.length;

  const state = { q, offer: offerId, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" };
  const href = (changes = {}) => {
    const merged = { ...state, ...changes };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v !== "" && v != null) params.set(k, String(v));
    return `/dashboard/students${params.size ? `?${params}` : ""}`;
  };
  const sortHref = (key) => href({ sort: key, dir: sort === key && dir === "asc" ? "desc" : "asc", page: "" });
  const filtered = Boolean(q || offerId);

  if (!filtered && all.length === 0) {
    return (
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
          {!creator.isDemo && <AddStudent offers={giveOffers} />}
        </div>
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
        {!creator.isDemo && <AddStudent offers={giveOffers} />}
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        {[
          ["Students", uniqueStudents],
          ["Added by me", byHand.size],
          ["Completed a course", finished.size],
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
          {Object.entries({ offer: offerId, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" })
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
          <StudentSelection key={rows.map((r) => r.id).join(",")} pageIds={rows.map((r) => r.id)}>
          <BulkBar />
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  {!creator.isDemo && <th scope="col" className="w-10 py-5 pl-6 pr-0"><HeaderCheck /></th>}
                  <th scope="col" className={cn("py-5 pr-4 font-semibold", creator.isDemo ? "pl-6" : "pl-3")}>
                    <span className="flex items-center gap-1">
                      Student
                      {sortLink("name", "name")}
                    </span>
                  </th>
                  <th scope="col" className={divider}>Contact</th>
                  <th scope="col" className={divider}>
                    <span className="flex items-center gap-1">
                      Offers
                      <details key={`offer-${offerId}`} className="relative">
                        <summary
                          aria-label="Filter by offer"
                          className={cn(
                            "flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900 [&::-webkit-details-marker]:hidden",
                            offerId && "text-brand-600"
                          )}
                        >
                          <Filter className="h-4 w-4" aria-hidden />
                        </summary>
                        <ul className="absolute left-0 top-full z-20 mt-2 max-h-72 w-64 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 text-sm font-normal shadow-lg">
                          <li>
                            <Link href={href({ offer: "", page: "" })} className={cn("block rounded-lg px-3 py-2 hover:bg-muted", !offerId && "bg-brand-50 font-semibold text-brand-700")}>
                              All offers
                            </Link>
                          </li>
                          {offers.map((o) => (
                            <li key={o.id}>
                              <Link href={href({ offer: o.id, page: "" })} className={cn("block rounded-lg px-3 py-2 hover:bg-muted", offerId === o.id && "bg-brand-50 font-semibold text-brand-700")}>
                                {o.title}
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
                  <th scope="col" className={`whitespace-nowrap px-4 py-5 text-right font-semibold ${stuck}`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id} className="border-b border-border last:border-0">
                    {!creator.isDemo && (
                      <td className="w-10 py-4 pl-6 pr-0 align-middle">
                        <RowCheck id={e.id} label={e.user.name || e.user.email} />
                      </td>
                    )}
                    <td className={cn("max-w-xs py-4 pr-4 align-middle", creator.isDemo ? "pl-6" : "pl-3")}>
                      <StudentDetails userId={e.id} name={e.user.name || "No name"} />
                    </td>
                    <td data-label="Contact" className="max-w-xs px-4 py-4 align-middle">
                      <p className="break-all">{e.user.email}</p>
                      {e.user.phone && <p className="text-muted-foreground">{e.user.phone}</p>}
                    </td>
                    <td data-label="Offers" className="max-w-xs px-4 py-4 align-middle">
                      {e.offer ? (
                        <span className="break-words">{e.offer.title}</span>
                      ) : e.byHand ? (
                        <span className="text-muted-foreground">Added by you</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td data-label="Joined" className="whitespace-nowrap px-4 py-4 align-middle">{formatDate(e.createdAt)}</td>
                    <td data-label="Actions" className={`px-4 py-4 align-middle ${stuck}`}>
                      <div className="flex items-center justify-end gap-2">
                        <StudentDetails userId={e.id} name={e.user.name || e.user.email} icon />
                        {!creator.isDemo && <GiveOffers userId={e.id} name={e.user.name || e.user.email} />}
                        {!creator.isDemo && <DeleteStudent userId={e.id} name={e.user.name || e.user.email} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </StudentSelection>
        )}

        <Pager page={current} pages={pages} total={all.length} pageSize={PAGE_SIZE} hrefFor={(n) => href({ page: n > 1 ? n : "" })} />
      </div>
    </div>
  );
}
