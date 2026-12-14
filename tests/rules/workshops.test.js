import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  attendeeCount,
  boughtOfferIds,
  buildSessions,
  canJoinWorkshop,
  cleanMeetingUrl,
  joinState,
  parseRecurrence,
  toZonedInput,
  workshopsForBuyer,
  zonedToUtc,
} from "@/lib/workshops";
import { makeCreator, makeOffer, makeUser, resetDb } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

describe("workshop times", () => {
  it("turns a wall-clock time in a zone into UTC, summer time included", () => {
    expect(zonedToUtc({ y: 2026, m: 12, d: 15, h: 11, min: 0 }, "Asia/Kolkata").toISOString()).toBe("2026-12-15T05:30:00.000Z");
    expect(zonedToUtc({ y: 2026, m: 1, d: 15, h: 9, min: 0 }, "America/New_York").toISOString()).toBe("2026-01-15T14:00:00.000Z");
    expect(zonedToUtc({ y: 2026, m: 7, d: 15, h: 9, min: 0 }, "America/New_York").toISOString()).toBe("2026-07-15T13:00:00.000Z");
    expect(toZonedInput(new Date("2026-12-15T05:30:00Z"), "Asia/Kolkata")).toEqual({ date: "2026-12-15", time: "11:00" });
  });

  it("builds one session, or a weekly series on the chosen days", () => {
    const one = buildSessions({ start: { date: "2026-12-15", time: "11:00" }, tz: "Asia/Kolkata", durationMin: 150, recurrence: null });
    expect(one).toHaveLength(1);
    expect(one[0].endsAt.toISOString()).toBe("2026-12-15T08:00:00.000Z");

    // 15 Dec 2026 is a Tuesday: Tue and Wed, every week, 4 sessions.
    const weekly = buildSessions({
      start: { date: "2026-12-15", time: "19:30" },
      tz: "Asia/Kolkata",
      durationMin: 60,
      recurrence: { frequency: "WEEKLY", interval: 1, weekdays: [2, 3], count: 4 },
    });
    expect(weekly.map((s) => toZonedInput(s.startsAt, "Asia/Kolkata").date)).toEqual(["2026-12-15", "2026-12-16", "2026-12-22", "2026-12-23"]);
    expect(weekly.map((s) => s.number)).toEqual([1, 2, 3, 4]);

    const daily = buildSessions({ start: { date: "2026-12-30", time: "08:00" }, tz: "Asia/Kolkata", durationMin: 30, recurrence: { frequency: "DAILY", interval: 2, weekdays: [], count: 3 } });
    expect(daily.map((s) => toZonedInput(s.startsAt, "Asia/Kolkata").date)).toEqual(["2026-12-30", "2027-01-01", "2027-01-03"]);
  });

  it("checks the repeat settings", () => {
    expect(parseRecurrence({ on: false }).value).toBeNull();
    expect(parseRecurrence({ on: true, frequency: "WEEKLY", interval: "1", weekdays: [], count: "4" }).error).toBeTruthy();
    expect(parseRecurrence({ on: true, frequency: "DAILY", interval: "1", count: "500" }).error).toBeTruthy();
    expect(parseRecurrence({ on: true, frequency: "WEEKLY", interval: "2", weekdays: [1, 1, 5], count: "10" }).value).toEqual({ frequency: "WEEKLY", interval: 2, weekdays: [1, 5], count: 10 });
  });

  it("opens joining 15 minutes before the start and closes at the end", () => {
    const occ = { startsAt: new Date("2026-12-15T10:00:00Z"), endsAt: new Date("2026-12-15T11:00:00Z") };
    expect(joinState(occ, new Date("2026-12-15T09:40:00Z"))).toBe("early");
    expect(joinState(occ, new Date("2026-12-15T09:45:00Z"))).toBe("open");
    expect(joinState(occ, new Date("2026-12-15T11:00:00Z"))).toBe("ended");
  });

  it("only takes https meeting links", () => {
    expect(cleanMeetingUrl("meet.google.com/abc-defg-hij").value).toBe("https://meet.google.com/abc-defg-hij");
    expect(cleanMeetingUrl("javascript:alert(1)").error).toBeTruthy();
    expect(cleanMeetingUrl("http://zoom.us/j/1").error).toBeTruthy();
    expect(cleanMeetingUrl("").error).toBeTruthy();
  });
});

describe("who may join a workshop", () => {
  async function paid(user, offer) {
    return db.order.create({
      data: { offerId: offer.id, userId: user.id, buyerName: "B", buyerEmail: user.email, buyerPhone: "9876543210", amountInr: offer.priceInr, status: "PAID" },
    });
  }

  it("lets buyers of a linked offer in, keeps out buyers of an excluded offer and everyone else", async () => {
    const { creator } = await makeCreator();
    const { offer: linked } = await makeOffer(creator);
    const { offer: excluded } = await makeOffer(creator);
    const workshop = await db.workshop.create({
      data: {
        creatorId: creator.id,
        title: "Live Q&A",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        startsAt: new Date(Date.now() + 3600000),
        durationMin: 60,
        offers: { create: [{ offerId: linked.id }, { offerId: excluded.id, excluded: true }] },
        occurrences: { create: [{ number: 1, startsAt: new Date(Date.now() + 3600000), endsAt: new Date(Date.now() + 7200000) }] },
      },
      include: { offers: true },
    });

    const buyer = await makeUser();
    const both = await makeUser();
    const stranger = await makeUser();
    await paid(buyer, linked);
    await paid(both, linked);
    await paid(both, excluded);
    // A refunded or unfinished order gives nothing.
    await db.order.create({ data: { offerId: linked.id, userId: stranger.id, buyerName: "S", buyerEmail: stranger.email, buyerPhone: "9876543210", amountInr: 1, status: "REFUNDED" } });

    expect(await canJoinWorkshop(buyer.id, workshop.id)).toBe(true);
    expect(await canJoinWorkshop(both.id, workshop.id)).toBe(false);
    expect(await canJoinWorkshop(stranger.id, workshop.id)).toBe(false);
    expect(await attendeeCount(workshop)).toBe(1);

    const visible = await db.workshop.findMany({ where: workshopsForBuyer(await boughtOfferIds(buyer.id)) });
    expect(visible.map((w) => w.id)).toEqual([workshop.id]);
  });
});
