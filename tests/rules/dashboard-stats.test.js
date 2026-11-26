import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { bucketDays, istDayKey, loadDashboardStats, percentChange } from "@/lib/dashboard-stats";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * DAY);

let k = 0;
// A paid order for an offer, `ago` days back. The creator keeps 90%.
async function sale(offer, { ago = 0, amountInr = 100_000, status = "PAID" } = {}) {
  const at = daysAgo(ago);
  k += 1;
  return db.order.create({
    data: {
      offerId: offer.id,
      buyerName: "Buyer",
      buyerEmail: `b${k}@example.test`,
      buyerPhone: "9999999999",
      amountInr,
      commissionInr: Math.round(amountInr * 0.1),
      creatorShareInr: amountInr - Math.round(amountInr * 0.1),
      status,
      paidAt: status === "PAID" ? at : null,
      createdAt: at,
    },
  });
}

async function enrol(userId, courseId, ago = 0) {
  return db.enrollment.create({ data: { userId, courseId, createdAt: daysAgo(ago) } });
}

describe("dashboard numbers", () => {
  it("add up the creator's share of paid sales in the period, and the one before it", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await sale(offer, { ago: 1 });
    await sale(offer, { ago: 3, amountInr: 200_000 });
    await sale(offer, { ago: 40 }); // the 30 days before this period
    await sale(offer, { ago: 100 }); // too old to count at all

    const s = await loadDashboardStats({ creatorId: creator.id, days: 30 });
    expect(s.totals).toMatchObject({ sales: 2, gross: 300_000, earned: 270_000, prevSales: 1, prevGross: 100_000, prevEarned: 90_000 });
  });

  it("leave out refunded, unpaid and free orders", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await sale(offer, { ago: 1 });
    await sale(offer, { ago: 1, status: "REFUNDED" });
    await sale(offer, { ago: 1, status: "CREATED" });
    await sale(offer, { ago: 1, amountInr: 0 });

    const s = await loadDashboardStats({ creatorId: creator.id, days: 7 });
    expect(s.totals).toMatchObject({ sales: 1, gross: 100_000 });
    expect(s.topOffers).toEqual([{ id: offer.id, title: offer.title, sales: 1, gross: 100_000 }]);
  });

  it("never include another creator's sales", async () => {
    const { creator } = await makeCreator();
    const { creator: other } = await makeCreator();
    const { offer: theirs } = await makeOffer(other);
    await sale(theirs, { ago: 1 });

    const s = await loadDashboardStats({ creatorId: creator.id, days: 30 });
    expect(s.totals.sales).toBe(0);
    expect(s.topOffers).toEqual([]);
  });

  it("give one row per day, with zeros on quiet days, and put a sale on its Indian calendar day", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await sale(offer, { ago: 2 });

    const s = await loadDashboardStats({ creatorId: creator.id, days: 7 });
    expect(s.series).toHaveLength(7);
    const day = s.series.find((d) => d.day === istDayKey(daysAgo(2)));
    expect(day).toMatchObject({ sales: 1, gross: 100_000 });
    expect(s.series.filter((d) => d.sales === 0)).toHaveLength(6);
  });

  it("count a sale just after midnight in India on the new Indian day", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    // 20:00 in UTC is 01:30 the next morning in India.
    const at = daysAgo(3);
    at.setUTCHours(20, 0, 0, 0);
    const order = await sale(offer, { ago: 3 });
    await db.order.update({ where: { id: order.id }, data: { paidAt: at, createdAt: at } });

    const s = await loadDashboardStats({ creatorId: creator.id, days: 7 });
    const next = new Date(at.getTime() + DAY).toISOString().slice(0, 10);
    expect(s.series.filter((d) => d.sales === 1).map((d) => d.day)).toEqual([next]);
  });

  it("draw a long period by week", async () => {
    const { creator } = await makeCreator();
    const s = await loadDashboardStats({ creatorId: creator.id, days: 365 });
    expect(s.series).toHaveLength(Math.ceil(365 / 7));
    expect(s.series[0].from <= s.series[0].to).toBe(true);
  });
});

describe("students", () => {
  it("count a person once, on the day they first joined, even with two courses", async () => {
    const { creator } = await makeCreator();
    const { courses } = await makeOffer(creator, { courses: 2 });
    const asha = await makeUser();
    await enrol(asha.id, courses[0].id, 2);
    await enrol(asha.id, courses[1].id, 1);
    const ravi = await makeUser();
    await enrol(ravi.id, courses[0].id, 45); // the period before

    const s = await loadDashboardStats({ creatorId: creator.id, days: 30 });
    expect(s.totals).toMatchObject({ students: 1, prevStudents: 1 });
    expect(s.totalStudents).toBe(2);
  });

  it("are not counted as new when they joined earlier and enrolled again now", async () => {
    const { creator } = await makeCreator();
    const { courses } = await makeOffer(creator, { courses: 2 });
    const asha = await makeUser();
    await enrol(asha.id, courses[0].id, 200);
    await enrol(asha.id, courses[1].id, 1);

    const s = await loadDashboardStats({ creatorId: creator.id, days: 30 });
    expect(s.totals.students).toBe(0);
  });
});

describe("course progress", () => {
  it("sorts each enrolled student by how far through the course they are", async () => {
    const { creator } = await makeCreator();
    const { courses } = await makeOffer(creator);
    const course = courses[0];
    const unit = await db.module.create({ data: { courseId: course.id, title: "M", position: 0 } });
    const lessons = [];
    for (let i = 0; i < 4; i++) lessons.push(await db.lesson.create({ data: { moduleId: unit.id, title: `L${i}`, position: i } }));

    const done = async (user, n) => {
      await enrol(user.id, course.id);
      for (const l of lessons.slice(0, n)) await db.lessonProgress.create({ data: { userId: user.id, lessonId: l.id } });
    };
    await done(await makeUser(), 0); // not started
    await done(await makeUser(), 1); // under half
    await done(await makeUser(), 2); // over half (exactly half counts here)
    await done(await makeUser(), 3); // over half
    await done(await makeUser(), 4); // finished

    const s = await loadDashboardStats({ creatorId: creator.id, days: 30 });
    expect(s.courses).toEqual([{ id: course.id, title: course.title, students: 5, notStarted: 1, underHalf: 1, overHalf: 2, finished: 1 }]);
    expect(s.progress).toMatchObject({ students: 5, finished: 1 });
  });

  it("treats a course with no lessons as not finished", async () => {
    const { creator } = await makeCreator();
    const { courses } = await makeOffer(creator);
    await enrol((await makeUser()).id, courses[0].id);
    const s = await loadDashboardStats({ creatorId: creator.id, days: 30 });
    expect(s.progress.finished).toBe(0);
    expect(s.progress.students).toBe(1);
  });
});

describe("helpers", () => {
  it("percentChange compares with the earlier period, and has no answer when there was nothing before", () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(5, 0)).toBeNull();
  });

  it("bucketDays adds up consecutive days", () => {
    const days = Array.from({ length: 10 }, (_, i) => ({ day: `2026-11-${String(i + 1).padStart(2, "0")}`, earned: 10, gross: 20, sales: 1, students: 2 }));
    const weeks = bucketDays(days, 7);
    expect(weeks).toHaveLength(2);
    expect(weeks[0]).toMatchObject({ from: "2026-11-01", to: "2026-11-07", earned: 70, sales: 7, students: 14 });
    expect(weeks[1]).toMatchObject({ from: "2026-11-08", to: "2026-11-10", earned: 30 });
  });
});
