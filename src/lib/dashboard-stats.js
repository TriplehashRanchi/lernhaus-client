import { db } from "@/lib/db";

// The numbers behind the creator dashboard. Everything is for one creator and one period (the last N
// days, in Indian time) and is compared with the period of the same length just before it.
//   "Earnings"  = the creator's share of paid orders (the platform's commission is taken off).
//   "Sales"     = paid orders that cost money. Free sign-ups and refunded orders are left out.
//   "Students"  = people counted once, on the day they first joined any of the creator's courses.
// Dates are cut into days with the Indian calendar, so a sale at 1am belongs to that day in India. (The
// database stores UTC without a time zone, so a value is first read as UTC and then moved to India.)

export const RANGES = [
  { value: "7", days: 7, label: "Last 7 days" },
  { value: "30", days: 30, label: "Last 30 days" },
  { value: "90", days: 90, label: "Last 90 days" },
  { value: "365", days: 365, label: "Last 12 months" },
];

const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;

// "2026-11-25": the Indian calendar day this moment falls on.
export const istDayKey = (date) => new Date(date.getTime() + IST).toISOString().slice(0, 10);

// The percentage change from `before` to `now`, or null when there is nothing to compare with.
export function percentChange(now, before) {
  if (!before) return null;
  return ((now - before) / before) * 100;
}

// Groups consecutive days into buckets of `size` days (weeks, for a long period). Each bucket keeps its
// first and last day and the sum of every number in it.
export function bucketDays(days, size) {
  if (size <= 1) return days.map((d) => ({ ...d, from: d.day, to: d.day }));
  const out = [];
  for (let i = 0; i < days.length; i += size) {
    const part = days.slice(i, i + size);
    out.push({
      day: part[0].day,
      from: part[0].day,
      to: part[part.length - 1].day,
      earned: part.reduce((s, d) => s + d.earned, 0),
      gross: part.reduce((s, d) => s + d.gross, 0),
      sales: part.reduce((s, d) => s + d.sales, 0),
      students: part.reduce((s, d) => s + d.students, 0),
    });
  }
  return out;
}

const num = (v) => Number(v ?? 0);

export async function loadDashboardStats({ creatorId, days, now = new Date() }) {
  const start = new Date(now.getTime() - days * DAY);
  const prevStart = new Date(now.getTime() - 2 * days * DAY);
  const sinceSql = start; // for readability in the queries below

  const [orderRows, studentRows, offerRows, courseRows, recent, totalStudents] = await Promise.all([
    db.$queryRaw`
      SELECT to_char(((COALESCE(o."paidAt", o."createdAt") AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day,
             count(*)::int AS sales,
             COALESCE(sum(o."creatorShareInr"), 0)::bigint AS earned,
             COALESCE(sum(o."amountInr"), 0)::bigint AS gross
      FROM "Order" o JOIN "Offer" f ON f.id = o."offerId"
      WHERE f."creatorId" = ${creatorId} AND o.status = 'PAID' AND o."amountInr" > 0
        AND COALESCE(o."paidAt", o."createdAt") >= ${prevStart}
      GROUP BY 1`,
    db.$queryRaw`
      SELECT to_char(((t.first AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, count(*)::int AS students
      FROM (
        SELECT e."userId", min(e."createdAt") AS first
        FROM "Enrollment" e JOIN "Course" c ON c.id = e."courseId"
        WHERE c."creatorId" = ${creatorId}
        GROUP BY e."userId"
        HAVING min(e."createdAt") >= ${prevStart}
      ) t
      GROUP BY 1`,
    db.$queryRaw`
      SELECT f.id, f.title, count(*)::int AS sales, COALESCE(sum(o."amountInr"), 0)::bigint AS gross
      FROM "Order" o JOIN "Offer" f ON f.id = o."offerId"
      WHERE f."creatorId" = ${creatorId} AND o.status = 'PAID' AND o."amountInr" > 0
        AND COALESCE(o."paidAt", o."createdAt") >= ${sinceSql}
      GROUP BY f.id, f.title
      ORDER BY gross DESC
      LIMIT 6`,
    // How far each enrolled student is through each course: not started, under half, over half, finished.
    db.$queryRaw`
      SELECT c.id, c.title,
             count(*)::int AS students,
             count(*) FILTER (WHERE s.done = 0)::int AS not_started,
             count(*) FILTER (WHERE s.done > 0 AND s.done * 2 < s.total)::int AS under_half,
             count(*) FILTER (WHERE s.done * 2 >= s.total AND s.done < s.total)::int AS over_half,
             count(*) FILTER (WHERE s.total > 0 AND s.done >= s.total)::int AS finished
      FROM "Course" c
      JOIN "Enrollment" e ON e."courseId" = c.id
      CROSS JOIN LATERAL (
        SELECT
          (SELECT count(*) FROM "Lesson" l JOIN "Module" m ON m.id = l."moduleId" WHERE m."courseId" = c.id) AS total,
          (SELECT count(*) FROM "LessonProgress" p JOIN "Lesson" l ON l.id = p."lessonId" JOIN "Module" m ON m.id = l."moduleId"
             WHERE m."courseId" = c.id AND p."userId" = e."userId") AS done
      ) s
      WHERE c."creatorId" = ${creatorId}
      GROUP BY c.id, c.title
      ORDER BY students DESC`,
    db.order.findMany({
      where: { offer: { creatorId }, status: "PAID", amountInr: { gt: 0 } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { offer: { select: { title: true } } },
    }),
    db.user.count({ where: { enrollments: { some: { course: { creatorId } } } } }),
  ]);

  // One row per day for this period and the one before it, with zeros on days nothing happened.
  const byDay = new Map();
  for (let i = 2 * days - 1; i >= 0; i--) byDay.set(istDayKey(new Date(now.getTime() - i * DAY)), { day: null, earned: 0, gross: 0, sales: 0, students: 0 });
  for (const [day, row] of byDay) row.day = day;
  for (const r of orderRows) {
    const row = byDay.get(r.day);
    if (row) Object.assign(row, { sales: r.sales, earned: num(r.earned), gross: num(r.gross) });
  }
  for (const r of studentRows) {
    const row = byDay.get(r.day);
    if (row) row.students = r.students;
  }
  const all = [...byDay.values()];
  const current = all.slice(days);
  const previous = all.slice(0, days);
  const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);

  const courses = courseRows.map((c) => ({
    id: c.id,
    title: c.title,
    students: c.students,
    notStarted: c.not_started,
    underHalf: c.under_half,
    overHalf: c.over_half,
    finished: c.finished,
  }));
  const progress = {
    students: sum(courses, "students"),
    notStarted: sum(courses, "notStarted"),
    underHalf: sum(courses, "underHalf"),
    overHalf: sum(courses, "overHalf"),
    finished: sum(courses, "finished"),
  };

  return {
    days,
    // A long period is drawn by week so the charts stay readable.
    series: bucketDays(current, days > 90 ? 7 : 1),
    totals: {
      earned: sum(current, "earned"),
      gross: sum(current, "gross"),
      sales: sum(current, "sales"),
      students: sum(current, "students"),
      prevEarned: sum(previous, "earned"),
      prevGross: sum(previous, "gross"),
      prevSales: sum(previous, "sales"),
      prevStudents: sum(previous, "students"),
    },
    totalStudents,
    topOffers: offerRows.map((o) => ({ id: o.id, title: o.title, sales: o.sales, gross: num(o.gross) })),
    courses,
    progress,
    recent,
  };
}
