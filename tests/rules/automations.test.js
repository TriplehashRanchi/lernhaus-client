import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { AUTOMATIONS, EMAIL_KINDS } from "@/lib/automation-meta";
import { courseNames, renderAutomation } from "@/lib/automation-render";
import { cleanTemplate, getAutomations, optOut, runAutomations, saveSettings, saveTemplate, sendTestEmail, setEnabled, unsubscribeUrl, validUnsubscribe } from "@/lib/automations";
import { sendAccessEmail } from "@/lib/purchase-email";
import { resetDb, makeCreator, makeOffer, makeUser, makePendingOrder } from "../helpers/factory.js";

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(async () => ({ ok: true })), emailConfigured: () => true }));

beforeEach(async () => {
  await resetDb();
  sendEmail.mockClear();
});
afterAll(() => db.$disconnect());

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms);

// A creator with a two-lesson course, and a way to enrol students and finish lessons.
async function setup({ dripType = "NO_DRIP", secondSectionAfterDays } = {}) {
  const { user: creatorUser, creator } = await makeCreator();
  const { offer, courses } = await makeOffer(creator);
  const course = await db.course.update({ where: { id: courses[0].id }, data: { dripType } });
  const lessons = [];
  for (let s = 0; s < 2; s++) {
    const section = await db.module.create({ data: { courseId: course.id, title: `S${s}`, position: s, dripAfterDays: s === 1 ? secondSectionAfterDays : null } });
    lessons.push(await db.lesson.create({ data: { moduleId: section.id, title: `L${s}`, position: 0 } }));
  }
  const student = async ({ joined = 0, email } = {}) => {
    const user = await makeUser(email);
    await db.enrollment.create({ data: { userId: user.id, courseId: course.id, createdAt: ago(joined) } });
    return user;
  };
  const finish = (user, index, when = 0) => db.lessonProgress.create({ data: { userId: user.id, lessonId: lessons[index].id, completedAt: ago(when) } });
  // Switched on `daysAgo` days ago, so older events count as "after it was switched on".
  const on = (kind, daysAgo = 100) => setEnabled(creator.id, kind, true, ago(daysAgo * DAY));
  return { creator, creatorUser, offer, course, lessons, student, finish, on };
}

const sentTo = (send) => send.mock.calls.map(([m]) => m.to);
const fakeSend = () => vi.fn(async () => ({ ok: true }));

describe("writing the email", () => {
  const template = { subject: "Hi {name}", body: "<p>Hello {name}, welcome to {course}. {unknown}</p>", buttonText: "Open {course}" };

  it("puts the details in, escaping anything that could add markup", () => {
    const out = renderAutomation({ template, vars: { name: "<script>x</script>", course: "A & B", link: "https://x.test/a" }, from: "Riya" });
    expect(out.html).not.toContain("<script>x");
    expect(out.html).toContain("&lt;script&gt;");
    expect(out.html).toContain("A &amp; B");
    expect(out.html).toContain('href="https://x.test/a"');
    expect(out.html).toContain("{unknown}");
    expect(out.text).toContain("Open A & B: https://x.test/a");
  });

  it("keeps the subject to one line", () => {
    const out = renderAutomation({ template, vars: { name: "A\r\nBcc: x@y.com", course: "c" } });
    expect(out.subject).toBe("Hi A Bcc: x@y.com");
  });

  it("adds the receipt and the stop link only when given", () => {
    const plain = renderAutomation({ template, vars: { name: "a", course: "c" } });
    expect(plain.html).not.toContain("Stop these emails");
    const full = renderAutomation({ template, vars: { name: "a", course: "c" }, receipt: [["Amount", "₹10"]], unsubscribeUrl: "https://x.test/u" });
    expect(full.html).toContain("Amount");
    expect(full.html).toContain("Stop these emails");
    expect(full.text).toContain("https://x.test/u");
  });

  it("has standard wording for every email that passes its own checks", () => {
    for (const kind of EMAIL_KINDS) expect(cleanTemplate(kind, AUTOMATIONS[kind].defaults)).toHaveProperty("value");
  });
});

describe("the creator's settings", () => {
  it("removes unsafe markup and refuses empty or out-of-range values", () => {
    const ok = cleanTemplate("NOT_STARTED", { subject: "s", body: '<p onclick="x()">hi</p><script>bad()</script>', buttonText: "go", delay: 5 });
    expect(ok.value.body).toBe("<p>hi</p>");
    const bad = cleanTemplate("NOT_STARTED", { subject: " ", body: "<p></p>", buttonText: "", delay: 0 });
    expect(Object.keys(bad.fieldErrors).sort()).toEqual(["body", "buttonText", "delay", "subject"]);
  });

  it("cleans the sender name and checks the reply address", async () => {
    const { creator } = await setup();
    expect(await saveSettings(creator.id, { fromName: "x", replyTo: "nope" })).toHaveProperty("error");
    await saveSettings(creator.id, { fromName: 'Riya <a@b.com>\r\n"', replyTo: "Me@Example.com" });
    expect((await getAutomations(creator.id)).settings).toEqual({ fromName: "Riya ab.com", replyTo: "me@example.com" });
  });

  it("remembers when an email was switched on, and saving the wording keeps it", async () => {
    const { creator } = await setup();
    const at = ago(3 * DAY);
    await setEnabled(creator.id, "COME_BACK", true, at);
    await saveTemplate(creator.id, "COME_BACK", { subject: "new", body: "<p>b</p>", buttonText: "go", delay: 9 });
    const row = (await getAutomations(creator.id)).templates.find((t) => t.kind === "COME_BACK");
    expect(row).toMatchObject({ enabled: true, subject: "new", delay: 9, sent: 0 });
    expect(row.enabledAt.getTime()).toBe(at.getTime());
    await setEnabled(creator.id, "COME_BACK", false);
    expect((await getAutomations(creator.id)).templates.find((t) => t.kind === "COME_BACK")).toMatchObject({ enabled: false, enabledAt: null, subject: "new" });
  });

  it("sends a test with made-up details to the address given", async () => {
    const { creator } = await setup();
    const send = fakeSend();
    const input = AUTOMATIONS.NOT_STARTED.defaults;
    expect(await sendTestEmail({ creator, kind: "NOT_STARTED", input, to: "bad", send })).toHaveProperty("error");
    expect(await sendTestEmail({ creator, kind: "NOT_STARTED", input, to: "me@example.com", send })).toEqual({ ok: true });
    expect(send.mock.calls[0][0]).toMatchObject({ to: "me@example.com", subject: expect.stringContaining("[Test] Asha") });
  });
});

describe("not started", () => {
  it("goes once, after the wait has passed and not before", async () => {
    const t = await setup();
    await t.on("NOT_STARTED");
    const due = await t.student({ joined: 3 * DAY + 10 * MIN });
    await t.student({ joined: 3 * DAY - 10 * MIN }); // ten minutes too early
    const send = fakeSend();
    expect(await runAutomations({ send })).toMatchObject({ sent: 1 });
    expect(sentTo(send)).toEqual([due.email]);
    expect(await runAutomations({ send })).toMatchObject({ sent: 0 });
  });

  it("is not for people who joined before it was switched on, or who started", async () => {
    const t = await setup();
    await t.on("NOT_STARTED", 5);
    await t.student({ joined: 20 * DAY });
    const started = await t.student({ joined: 4 * DAY });
    await t.finish(started, 0, DAY);
    const send = fakeSend();
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends nothing while off, for an unpublished course, or to someone who unsubscribed", async () => {
    const t = await setup();
    const student = await t.student({ joined: 4 * DAY });
    const send = fakeSend();
    await runAutomations({ send });
    await t.on("NOT_STARTED");
    await db.course.update({ where: { id: t.course.id }, data: { status: "DRAFT" } });
    await runAutomations({ send });
    await db.course.update({ where: { id: t.course.id }, data: { status: "PUBLISHED" } });
    const url = new URL(unsubscribeUrl(t.creator.id, student.email));
    await optOut(t.creator.id, student.email, url.searchParams.get("t"));
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();
  });

  it("signs with the creator's name and reply address, and carries a stop link", async () => {
    const t = await setup();
    await saveSettings(t.creator.id, { fromName: "Riya Teaches", replyTo: "riya@example.com" });
    await t.on("NOT_STARTED");
    await t.student({ joined: 4 * DAY });
    const send = fakeSend();
    await runAutomations({ send });
    const mail = send.mock.calls[0][0];
    expect(mail).toMatchObject({ fromName: "Riya Teaches", replyTo: "riya@example.com" });
    expect(mail.headers["List-Unsubscribe"]).toContain("/unsubscribe?");
    expect(mail.html).toContain(`next=%2Flearn%2F${t.course.id}`);
  });

  it("tries a failed email again, three times in all", async () => {
    const t = await setup();
    await t.on("NOT_STARTED");
    await t.student({ joined: 4 * DAY });
    const send = vi.fn(async () => ({ ok: false }));
    for (let i = 0; i < 5; i++) await runAutomations({ send });
    expect(send).toHaveBeenCalledTimes(3);
    expect(await db.emailSend.findFirst()).toMatchObject({ status: "FAILED", attempts: 3 });
  });

  it("does not send twice when two runs happen at once", async () => {
    const t = await setup();
    await t.on("NOT_STARTED");
    await t.student({ joined: 4 * DAY });
    const send = fakeSend();
    await Promise.all([runAutomations({ send }), runAutomations({ send })]);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("come back", () => {
  it("goes after a quiet week to someone partway through", async () => {
    const t = await setup();
    await t.on("COME_BACK");
    const idle = await t.student({ joined: 30 * DAY });
    await t.finish(idle, 0, 7 * DAY + 10 * MIN);
    const recent = await t.student({ joined: 30 * DAY });
    await t.finish(recent, 0, 7 * DAY - 10 * MIN);
    await t.student({ joined: 30 * DAY }); // never started
    const done = await t.student({ joined: 30 * DAY });
    await t.finish(done, 0, 20 * DAY);
    await t.finish(done, 1, 20 * DAY);
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([idle.email]);
  });

  it("leaves alone a student whose next lesson is still locked", async () => {
    const t = await setup({ dripType: "ENROLMENT_DATE", secondSectionAfterDays: 60 });
    await t.on("COME_BACK");
    const waiting = await t.student({ joined: 30 * DAY });
    await t.finish(waiting, 0, 10 * DAY);
    const send = fakeSend();
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();
    // Once the section opens, the reminder goes.
    await db.enrollment.updateMany({ where: { userId: waiting.id }, data: { createdAt: ago(90 * DAY) } });
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([waiting.email]);
  });

  it("ignores a wait that ran out before it was switched on", async () => {
    const t = await setup();
    await t.on("COME_BACK", 1);
    const old = await t.student({ joined: 60 * DAY });
    await t.finish(old, 0, 30 * DAY);
    const send = fakeSend();
    await runAutomations({ send });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("course completed", () => {
  it("goes when the last lesson is finished after it was switched on", async () => {
    const t = await setup();
    await t.on("COURSE_COMPLETED", 2);
    const fresh = await t.student({ joined: 10 * DAY });
    await t.finish(fresh, 0, DAY);
    await t.finish(fresh, 1, 5 * MIN);
    const old = await t.student({ joined: 20 * DAY });
    await t.finish(old, 0, 10 * DAY);
    await t.finish(old, 1, 10 * DAY);
    const half = await t.student();
    await t.finish(half, 0);
    const send = fakeSend();
    await runAutomations({ send });
    expect(sentTo(send)).toEqual([fresh.email]);
  });
});

describe("purchase drop-off", () => {
  const abandoned = async (offer, hoursAgo, email) => {
    const order = await makePendingOrder(offer, email ? { email } : {});
    return db.order.update({ where: { id: order.id }, data: { createdAt: ago(hoursAgo * HOUR) } });
  };
  const notPaid = async () => false;

  it("reminds once, a few hours later, with a link to the offer", async () => {
    const t = await setup();
    await t.on("PURCHASE_DROPOFF");
    await abandoned(t.offer, 4, "asha@example.test");
    await abandoned(t.offer, 5, "asha@example.test"); // a second try at the same offer
    await abandoned(t.offer, 1, "tooearly@example.test");
    await abandoned(t.offer, 24 * 9, "tooold@example.test");
    const send = fakeSend();
    await runAutomations({ send, checkPaid: notPaid });
    await runAutomations({ send, checkPaid: notPaid });
    expect(sentTo(send)).toEqual(["asha@example.test"]);
    expect(send.mock.calls[0][0].html).toContain(`/c/${t.creator.slug}/${t.offer.slug}`);
  });

  it("never reminds someone who paid, or who already has the course", async () => {
    const t = await setup();
    await t.on("PURCHASE_DROPOFF");
    await abandoned(t.offer, 4, "paid-later@example.test");
    const paid = await abandoned(t.offer, 4, "paid-later@example.test");
    await db.order.update({ where: { id: paid.id }, data: { status: "PAID" } });
    await t.student({ email: "has-it@example.test" });
    await abandoned(t.offer, 4, "has-it@example.test");
    const send = fakeSend();
    await runAutomations({ send, checkPaid: notPaid });
    expect(send).not.toHaveBeenCalled();
  });

  it("asks Razorpay first, and waits when it cannot say", async () => {
    const t = await setup();
    await t.on("PURCHASE_DROPOFF");
    await abandoned(t.offer, 4, "asha@example.test");
    const send = fakeSend();
    await runAutomations({ send, checkPaid: async () => true });
    await runAutomations({ send, checkPaid: async () => Promise.reject(new Error("down")) });
    expect(send).not.toHaveBeenCalled();
    await runAutomations({ send, checkPaid: notPaid });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("purchase confirmation", () => {
  const paidOrder = async (offer) => {
    const order = await makePendingOrder(offer, { email: "buyer@example.test" });
    return db.order.update({ where: { id: order.id }, data: { status: "PAID", paidAt: new Date() } });
  };

  it("is the standard receipt while off", async () => {
    const t = await setup();
    const order = await paidOrder(t.offer);
    await sendAccessEmail({ order, offerTitle: t.offer.title, creatorName: t.creator.displayName });
    expect(sendEmail.mock.calls[0][0].subject).toBe(`Your receipt for ${t.offer.title}`);
    expect(await db.emailSend.count()).toBe(0);
  });

  it("is the creator's wording when on, still with the receipt and the way in", async () => {
    const t = await setup();
    await saveTemplate(t.creator.id, "PURCHASE_CONFIRMATION", { subject: "Welcome {name}", body: "<p>Glad you came.</p>", buttonText: "Open" });
    await t.on("PURCHASE_CONFIRMATION");
    const order = await paidOrder(t.offer);
    await sendAccessEmail({ order, offerTitle: t.offer.title, creatorName: t.creator.displayName });
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.subject).toMatch(/^Welcome /);
    expect(mail.html).toContain("Glad you came.");
    expect(mail.html).toContain(order.id); // the reference
    expect(mail.html).toContain("/login?");
    expect(mail.html).not.toContain("Stop these emails");
    expect(await db.emailSend.findFirst()).toMatchObject({ kind: "PURCHASE_CONFIRMATION", status: "SENT" });
  });
});

describe("{course} and {offer}", () => {
  it("are the courses inside the offer and the offer itself", async () => {
    const t = await setup();
    const second = await db.course.create({ data: { creatorId: t.creator.id, slug: "second", title: "Second Course", status: "PUBLISHED" } });
    await db.offerItem.create({ data: { offerId: t.offer.id, courseId: second.id, position: 1 } });
    await saveTemplate(t.creator.id, "PURCHASE_CONFIRMATION", { subject: "{offer}", body: "<p>Joined {course}.</p>", buttonText: "Open" });
    await t.on("PURCHASE_CONFIRMATION");
    const order = await makePendingOrder(t.offer, { email: "buyer@example.test" });
    await sendAccessEmail({ order, offerTitle: t.offer.title, creatorName: t.creator.displayName });
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.subject).toBe(t.offer.title);
    expect(mail.text).toContain(`Joined ${t.course.title} and Second Course.`);
  });

  it("lists one, two or several courses in a sentence", () => {
    expect(courseNames([], "Bundle")).toBe("Bundle");
    expect(courseNames(["A"])).toBe("A");
    expect(courseNames(["A", "B", "C"])).toBe("A, B and C");
  });
});

describe("the stop link", () => {
  it("only works as we made it", async () => {
    const t = await setup();
    const token = new URL(unsubscribeUrl(t.creator.id, "A@Example.test")).searchParams.get("t");
    expect(validUnsubscribe(t.creator.id, "a@example.test", token)).toBe(true);
    expect(validUnsubscribe(t.creator.id, "someone@example.test", token)).toBe(false);
    expect(validUnsubscribe("other", "a@example.test", token)).toBe(false);
    expect(await optOut(t.creator.id, "someone@example.test", token)).toHaveProperty("error");
    expect(await db.emailOptOut.count()).toBe(0);
  });
});
