import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { AUTOMATIONS, EMAIL_KINDS } from "@/lib/automation-meta";
import { cleanTemplate, runAutomations, setEnabled, sendTestEmail, unsubscribeUrl, optOut } from "@/lib/automations";
import { durationLabel, queueWorkshopNotice } from "@/lib/workshop-notices";
import { deleteOccurrence, deleteWorkshop, saveWorkshop } from "@/app/dashboard/workshops/actions";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

let signedIn;
vi.mock("@/lib/auth", () => ({ requireModule: vi.fn(async () => signedIn) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(async () => ({ ok: true })), emailConfigured: () => true }));

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms);
const later = (ms) => new Date(Date.now() + ms);
const fakeSend = () => vi.fn(async () => ({ ok: true }));
const sentTo = (send) => send.mock.calls.map(([m]) => m.to).sort();
const on = (creator, kind, daysAgo = 100) => setEnabled(creator.id, kind, true, ago(daysAgo * DAY));

// A student who bought the offer.
async function buyer(offer, email) {
  const user = await makeUser(email);
  await db.order.create({
    data: { offerId: offer.id, userId: user.id, buyerName: "S", buyerEmail: user.email, buyerPhone: "9876543210", amountInr: 100, status: "PAID", paidAt: ago(DAY) },
  });
  return user;
}

describe("the new emails", () => {
  it("are all listed, with their own address and wording that passes its own checks", () => {
    expect(EMAIL_KINDS).toHaveLength(16);
    expect(new Set(EMAIL_KINDS.map((k) => AUTOMATIONS[k].slug)).size).toBe(16);
    for (const kind of EMAIL_KINDS) expect(cleanTemplate(kind, AUTOMATIONS[kind].defaults)).toHaveProperty("value");
  });

  it("can send a test of any of them with made-up details", async () => {
    const { creator } = await makeCreator();
    for (const kind of EMAIL_KINDS) {
      const send = fakeSend();
      expect(await sendTestEmail({ creator, kind, input: AUTOMATIONS[kind].defaults, to: "me@example.com", send })).toEqual({ ok: true });
      const mail = send.mock.calls[0][0];
      expect(mail.subject).not.toMatch(/\{[a-zA-Z]+\}/);
      expect(mail.html).not.toMatch(/\{[a-zA-Z]+\}/);
    }
  });

  it("writes lengths the way a person would", () => {
    expect([45, 60, 90, 120].map(durationLabel)).toEqual(["45 min", "1 hour", "1 hour 30 min", "2 hours"]);
  });
});

describe("10% and 50% of a course", () => {
  // A course of four lessons: 10% is the first lesson, 50% the second.
  async function course() {
    const { creator } = await makeCreator();
    const { courses } = await makeOffer(creator);
    const section = await db.module.create({ data: { courseId: courses[0].id, title: "S", position: 0 } });
    const lessons = [];
    for (let i = 0; i < 4; i++) lessons.push(await db.lesson.create({ data: { moduleId: section.id, title: `L${i}`, position: i } }));
    const student = async () => {
      const user = await makeUser();
      await db.enrollment.create({ data: { userId: user.id, courseId: courses[0].id, createdAt: ago(30 * DAY) } });
      return user;
    };
    const finish = (user, i, when = 0) => db.lessonProgress.create({ data: { userId: user.id, lessonId: lessons[i].id, completedAt: ago(when) } });
    return { creator, student, finish };
  }

  it("each goes once, when that point is reached after it was switched on", async () => {
    const t = await course();
    await on(t.creator, "PROGRESS_10");
    await on(t.creator, "PROGRESS_50");
    const a = await t.student();
    await t.finish(a, 0, HOUR);
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([a.email]);
    expect(await db.emailSend.findMany({ select: { kind: true } })).toEqual([{ kind: "PROGRESS_10" }]);

    await t.finish(a, 1, 5 * MIN);
    await runAutomations({ send });
    expect((await db.emailSend.findMany({ select: { kind: true }, orderBy: { kind: "asc" } })).map((r) => r.kind)).toEqual(["PROGRESS_10", "PROGRESS_50"]);
    await runAutomations({ send });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("is not for someone who passed that point before it was switched on", async () => {
    const t = await course();
    const old = await t.student();
    await t.finish(old, 0, 20 * DAY);
    await t.finish(old, 1, 19 * DAY);
    await on(t.creator, "PROGRESS_10", 2);
    await on(t.creator, "PROGRESS_50", 2);
    await t.finish(old, 2, HOUR); // later progress does not bring the old milestones back
    const send = fakeSend();
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("failed purchase reminder", () => {
  async function order(offer, hoursAgo, email) {
    return db.order.create({
      data: { offerId: offer.id, buyerName: "B", buyerEmail: email, buyerPhone: "9876543210", amountInr: 100, status: "CREATED", razorpayOrderId: `o_${email}`, createdAt: ago(hoursAgo * HOUR) },
    });
  }

  it("goes only when Razorpay says the payment failed, and once", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await on(creator, "PURCHASE_FAILED");
    await order(offer, 3, "failed@example.test");
    await order(offer, 3, "abandoned@example.test");
    const checkFailed = vi.fn(async (o) => o.buyerEmail === "failed@example.test");
    const send = fakeSend();
    await runAutomations({ send, checkFailed, checkPaid: async () => false });
    expect(sentTo(send)).toEqual(["failed@example.test"]);
    await runAutomations({ send, checkFailed, checkPaid: async () => false });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("waits for its hours, and the drop-off reminder steps aside for a failed payment", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await on(creator, "PURCHASE_FAILED");
    await on(creator, "PURCHASE_DROPOFF");
    await order(offer, 0.2, "soon@example.test"); // the wait is not over yet
    await order(offer, 5, "failed@example.test");
    await order(offer, 5, "left@example.test");
    const checkFailed = async (o) => o.buyerEmail !== "left@example.test";
    const send = fakeSend();
    await runAutomations({ send, checkFailed, checkPaid: async () => false });
    const kinds = Object.fromEntries((await db.emailSend.findMany()).map((r) => [r.dedupeKey.split(":")[1], r.kind]));
    expect(kinds).toEqual({ "failed@example.test": "PURCHASE_FAILED", "left@example.test": "PURCHASE_DROPOFF" });
  });
});

describe("workshop reminders and follow-up", () => {
  async function workshop(creator, offer, { startsIn, minutes = 60 }) {
    const startsAt = later(startsIn);
    const w = await db.workshop.create({
      data: { creatorId: creator.id, title: "Live class", meetingUrl: "https://meet.example.com/x", startsAt, durationMin: minutes, offers: { create: [{ offerId: offer.id }] } },
    });
    await db.workshopOccurrence.create({ data: { workshopId: w.id, number: 1, startsAt, endsAt: new Date(startsAt.getTime() + minutes * MIN) } });
    return w;
  }

  it("goes to the people who can join, 24 hours and 30 minutes ahead, once each", async () => {
    const { creator } = await makeCreator();
    const { offer, courses } = await makeOffer(creator);
    const other = await makeOffer(creator);
    await on(creator, "WORKSHOP_REMIND_24H");
    await on(creator, "WORKSHOP_REMIND_30M");
    const a = await buyer(offer);
    await buyer(other.offer); // bought something else: not invited
    await workshop(creator, offer, { startsIn: 23 * HOUR });
    expect(courses).toHaveLength(1);
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([a.email]);
    expect(send.mock.calls[0][0].subject).toBe("Tomorrow: Live class");
    expect(send.mock.calls[0][0].html).toContain("next=%2Flearn%2Fworkshops");
    await runAutomations({ send });
    expect(send).toHaveBeenCalledTimes(1);

    // Thirty minutes later in the day, the second reminder goes.
    await db.workshopOccurrence.updateMany({ data: { startsAt: later(20 * MIN), endsAt: later(80 * MIN) } });
    await runAutomations({ send });
    expect(send.mock.calls.map(([m]) => m.subject)).toEqual(["Tomorrow: Live class", "Live class starts in 30 minutes"]);
  });

  it("does not go too early, nor for a reminder time before it was switched on, nor to someone who opted out", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const a = await buyer(offer);
    const b = await buyer(offer);
    await workshop(creator, offer, { startsIn: 26 * HOUR });
    await on(creator, "WORKSHOP_REMIND_24H");
    const send = fakeSend();
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();

    // The session is 20 hours away, but the 24-hour mark passed before the email was switched on.
    await db.workshopOccurrence.updateMany({ data: { startsAt: later(20 * HOUR), endsAt: later(21 * HOUR) } });
    await setEnabled(creator.id, "WORKSHOP_REMIND_24H", false);
    await setEnabled(creator.id, "WORKSHOP_REMIND_24H", true, ago(HOUR));
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();

    await setEnabled(creator.id, "WORKSHOP_REMIND_24H", false);
    await setEnabled(creator.id, "WORKSHOP_REMIND_24H", true, ago(2 * DAY));
    await optOut(creator.id, a.email, new URL(unsubscribeUrl(creator.id, a.email)).searchParams.get("t"));
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([b.email]);
  });

  it("sends the follow-up 15 minutes after the session ends", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const a = await buyer(offer);
    await on(creator, "WORKSHOP_FOLLOWUP");
    await workshop(creator, offer, { startsIn: -(75 * MIN) }); // began 75 min ago, ended 15 min ago
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([a.email]);
    expect(send.mock.calls[0][0].subject).toBe("Thank you for joining Live class");

    await db.workshopOccurrence.updateMany({ data: { startsAt: ago(30 * MIN), endsAt: ago(5 * MIN) } });
    const again = fakeSend();
    await runAutomations({ send: again });
    expect(again).not.toHaveBeenCalled(); // too soon, and this one was already sent
  });
});

describe("workshop notices", () => {
  const offers = (offer) => [{ offerId: offer.id, excluded: false }];
  const details = (offer) => ({ title: "Live class", timezone: "Asia/Kolkata", durationMin: 90, recurrence: null, offers: offers(offer) });

  it("are written down only while that email is on, and never for the demo school", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const base = { creator, kind: "WORKSHOP_SCHEDULED", workshop: details(offer), startsAt: later(3 * DAY) };
    expect(await queueWorkshopNotice(base)).toBe(false);
    await on(creator, "WORKSHOP_SCHEDULED");
    expect(await queueWorkshopNotice({ ...base, creator: { ...creator, isDemo: true } })).toBe(false);
    expect(await queueWorkshopNotice(base)).toBe(true);
    expect(await db.workshopNotice.count()).toBe(1);
  });

  it("tell everyone who can join about a new workshop, with its date and time in the workshop's time zone", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const a = await buyer(offer);
    await on(creator, "WORKSHOP_SCHEDULED");
    await queueWorkshopNotice({ creator, kind: "WORKSHOP_SCHEDULED", workshop: details(offer), startsAt: new Date("2027-01-12T13:30:00Z") });
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([a.email]);
    const mail = send.mock.calls[0][0];
    expect(mail.subject).toBe("New workshop: Live class");
    expect(mail.text).toContain("Jan 12, 2027 at 7:00 PM IST");
    expect(mail.text).toContain("1 hour 30 min");
    await runAutomations({ send });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("can still tell people about a workshop that has been deleted", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const a = await buyer(offer);
    await on(creator, "WORKSHOP_CANCELLED");
    const w = await db.workshop.create({
      data: { creatorId: creator.id, title: "Live class", meetingUrl: "https://meet.example.com/x", startsAt: later(2 * DAY), durationMin: 60, offers: { create: [{ offerId: offer.id }] } },
    });
    await db.workshopOccurrence.create({ data: { workshopId: w.id, number: 1, startsAt: later(2 * DAY), endsAt: later(2 * DAY + HOUR) } });
    signedIn = { user: { id: "u" }, creator };
    expect(await deleteWorkshop(w.id)).toEqual({ ok: true });
    expect(await db.workshop.count()).toBe(0);
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([a.email]);
    expect(send.mock.calls[0][0].subject).toBe("Live class is cancelled");
  });
});

describe("the coach's workshop actions", () => {
  const form = (data) => {
    const fd = new FormData();
    fd.set("data", JSON.stringify(data));
    return fd;
  };
  const dateIn = (days, hour = 10) => {
    const d = new Date(Date.now() + days * DAY);
    return { date: d.toISOString().slice(0, 10), time: `${String(hour).padStart(2, "0")}:00` };
  };
  const base = (offer, extra = {}) => ({ title: "Live class", platform: "CUSTOM", meetingUrl: "https://meet.example.com/abc", timezone: "UTC", hours: 1, minutes: 0, offerIds: [offer.id], ...dateIn(5), ...extra });

  async function setup() {
    const { user, creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    signedIn = { user, creator };
    for (const kind of ["WORKSHOP_SCHEDULED", "WORKSHOP_RECURRING", "WORKSHOP_RESCHEDULED", "WORKSHOP_CANCELLED"]) await on(creator, kind);
    return { creator, offer };
  }
  const kinds = async () => (await db.workshopNotice.findMany({ orderBy: { createdAt: "asc" } })).map((n) => n.kind);

  it("announces a new workshop, a repeating one, and a moved one, but not a change of title", async () => {
    const { offer } = await setup();
    expect(await saveWorkshop(form(base(offer)))).toEqual({ ok: true });
    const w = await db.workshop.findFirst();
    expect(await kinds()).toEqual(["WORKSHOP_SCHEDULED"]);

    expect(await saveWorkshop(form({ ...base(offer), id: w.id, title: "New title" }))).toEqual({ ok: true });
    expect(await kinds()).toEqual(["WORKSHOP_SCHEDULED"]);

    expect(await saveWorkshop(form({ ...base(offer, dateIn(6)), id: w.id }))).toEqual({ ok: true });
    expect(await kinds()).toEqual(["WORKSHOP_SCHEDULED", "WORKSHOP_RESCHEDULED"]);
    const moved = await db.workshopNotice.findFirst({ where: { kind: "WORKSHOP_RESCHEDULED" } });
    expect(moved.oldStartsAt).toEqual(w.startsAt);

    await saveWorkshop(form(base(offer, { title: "Series", recurrence: { on: true, frequency: "DAILY", interval: 1, count: 3 } })));
    expect(await kinds()).toEqual(["WORKSHOP_SCHEDULED", "WORKSHOP_RESCHEDULED", "WORKSHOP_RECURRING"]);
    expect((await db.workshopNotice.findFirst({ where: { kind: "WORKSHOP_RECURRING" } })).sessions).toBe(3);
  });

  it("says a session is cancelled, and the whole workshop when the last one goes", async () => {
    const { offer } = await setup();
    await saveWorkshop(form(base(offer, { title: "Series", recurrence: { on: true, frequency: "DAILY", interval: 1, count: 2 } })));
    const occurrences = await db.workshopOccurrence.findMany({ orderBy: { startsAt: "asc" } });
    await deleteOccurrence(occurrences[0].id);
    const first = await db.workshopNotice.findFirst({ where: { kind: "WORKSHOP_CANCELLED" } });
    expect(first.startsAt).toEqual(occurrences[0].startsAt);
    expect(first.sessions).toBe(1);
    await deleteOccurrence(occurrences[1].id);
    expect(await db.workshopNotice.count({ where: { kind: "WORKSHOP_CANCELLED" } })).toBe(2);
    expect(await db.workshop.count()).toBe(0);
  });
});
