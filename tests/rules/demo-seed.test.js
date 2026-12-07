import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The list of uploaded samples starts empty (nothing uploaded yet). One test fills it in, so the objects are
// shared with the mock and changed in place.
const media = vi.hoisted(() => ({ videos: {}, files: {} }));
vi.mock("@/lib/demo/sample-media.json", () => ({ default: media }));
// The owner replaces content.js with the real school, so these tests read a fixed copy of the first content.
vi.mock("@/lib/demo/content", () => import("../fixtures/demo-content.js"));

import { db } from "@/lib/db";
import { demoContent } from "@/lib/demo/content";
import { checkContent, seedDemoSchool } from "@/lib/demo/seed";
import { DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL, isDemoEmail } from "@/lib/demo/constants";
import { days, makeCreator, makeOffer, makeUser, resetDb } from "../helpers/factory.js";

const NOW = new Date("2026-12-04T06:30:00Z");
const MEDIA_TYPES = ["VIDEO", "AUDIO", "IMAGE", "PDF"];

beforeEach(resetDb);
afterEach(() => {
  for (const key of Object.keys(media.videos)) delete media.videos[key];
  for (const key of Object.keys(media.files)) delete media.files[key];
});
afterAll(() => db.$disconnect());

// What the reset makes before it seeds: the demo creator (flagged) and the demo student.
async function demoAccounts() {
  const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator", role: "CREATOR" } });
  const creator = await db.creator.create({
    data: { userId: user.id, slug: demoContent.school.slug, displayName: demoContent.school.displayName, isDemo: true },
  });
  const student = await db.user.create({ data: { id: randomUUID(), email: DEMO_STUDENT_EMAIL, name: "Demo Student" } });
  return { creator, student };
}

const seed = ({ creator, student }) => seedDemoSchool({ creatorId: creator.id, studentUserId: student.id, now: NOW });
const published = demoContent.courses.filter((c) => c.status === "PUBLISHED");

describe("content.js", () => {
  it("passes the content checks", async () => {
    const { demoContent: real } = await vi.importActual("@/lib/demo/content");
    expect(() => checkContent(real)).not.toThrow();
  });
});

describe("the content checks", () => {
  const broken = (change) => {
    const content = structuredClone(demoContent);
    change(content);
    return () => checkContent(content);
  };
  const lessons = (content) => content.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons));

  it("pass the test copy", () => {
    expect(() => checkContent(demoContent)).not.toThrow();
  });

  it("find the typos the seed would stop at, each with a content.js message", () => {
    expect(broken((c) => (lessons(c)[1].title = lessons(c)[0].title))).toThrow(/^content\.js: lesson title ".+" is used twice$/);
    expect(broken((c) => (lessons(c)[0].type = "MOVIE"))).toThrow(/^content\.js: lesson ".+" has an unknown type "MOVIE"$/);
    expect(broken((c) => (c.courses[0].dripType = "WEEKLY"))).toThrow(/^content\.js: course ".+" has an unknown dripType "WEEKLY"$/);
    expect(broken((c) => (c.courses[0].status = "LIVE"))).toThrow(/^content\.js: course ".+" must be PUBLISHED or DRAFT$/);
    expect(broken((c) => (c.courses[1].slug = c.courses[0].slug))).toThrow(/^content\.js: the course slug ".+" is used twice$/);
    expect(broken((c) => (c.offers[0].slug = "Not A Slug"))).toThrow(/^content\.js: offer slug "Not A Slug" is not valid/);
    expect(broken((c) => (c.offers[0].courses = ["no-such-course"]))).toThrow('content.js: there is no course "no-such-course"');
    expect(broken((c) => (c.offers[0].price = 0.5))).toThrow(/^content\.js: offer ".+" needs a price of at least 1 rupee$/);
    expect(broken((c) => (c.coupons[0].code = "no spaces!"))).toThrow('content.js: coupon code "no spaces!" is not valid');
    expect(broken((c) => (c.school.socialLinks = { instagram: "not a link" }))).toThrow(/^content\.js: the school's instagram link is not valid$/);
    expect(broken((c) => (c.certificates[0].design = "neon"))).toThrow(/^content\.js: the certificate for ".+" has an unknown design "neon"$/);
    expect(broken((c) => (c.affiliates[0].code = "x"))).toThrow(/^content\.js: affiliate code "x"/);
    expect(broken((c) => (c.automations.enabled = ["SOMETIMES"]))).toThrow('content.js: unknown automatic email "SOMETIMES"');
    expect(broken((c) => (c.community.feed[0].comments[0].from = "Nobody Known"))).toThrow(/^content\.js: .*"Nobody Known" is not in the students list/);
    expect(broken((c) => (c.questions[0].lesson = "No such lesson"))).toThrow('content.js: there is no lesson titled "No such lesson"');
    expect(broken((c) => (c.storefront.sections[0].offers = ["no-such-offer"]))).toThrow('content.js: there is no offer "no-such-offer"');
  });
});

describe("the test copy of the content", () => {
  it("has the shape these tests rely on", () => {
    expect(demoContent.school.slug).toBe("academy-demo");
    expect(demoContent.courses).toHaveLength(4);
    expect(published).toHaveLength(3);
    expect(demoContent.courses.filter((c) => c.status === "DRAFT")).toHaveLength(1);
    expect(demoContent.courses.some((c) => c.dripType === "ENROLMENT_DATE")).toBe(true);
    expect(demoContent.students).toHaveLength(40);
    expect(demoContent.gamification.badges).toHaveLength(4);
    expect(demoContent.coupons).toHaveLength(2);
    expect(demoContent.affiliates).toHaveLength(2);
    expect(demoContent.offers.filter((o) => o.type === "FREE")).toHaveLength(1);
    expect(demoContent.offers.some((o) => o.courses.length > 1)).toBe(true);
  });

  it("covers every kind of lesson in each published course", () => {
    for (const course of published) {
      const types = new Set(course.sections.flatMap((s) => s.lessons.map((l) => l.type)));
      expect([...types].sort(), course.title).toEqual(expect.arrayContaining(["AUDIO", "IMAGE", "LINK", "PDF", "TEXT", "VIDEO"]));
    }
  });
});

describe("seedDemoSchool", () => {
  it("builds a lived-in school from the content file", async () => {
    const accounts = await demoAccounts();
    const { creator, student } = accounts;
    const started = Date.now();
    const result = await seed(accounts);
    expect(Date.now() - started).toBeLessThan(30_000);

    // Courses
    expect(await db.course.count({ where: { creatorId: creator.id } })).toBe(demoContent.courses.length);
    expect(result.courses).toBe(demoContent.courses.length);

    // Sample students: 40 on the demo domain
    const sample = await db.user.findMany({ where: { email: { startsWith: "student-" } } });
    expect(sample).toHaveLength(40);
    expect(sample.every((u) => isDemoEmail(u.email))).toBe(true);
    expect(result.students).toBe(40);

    // Orders: test mode, inside the last 90 days, with no Razorpay ids
    const paid = await db.order.findMany({ where: { offer: { creatorId: creator.id }, status: "PAID" } });
    expect(paid.length).toBeGreaterThanOrEqual(30);
    expect(paid.every((o) => o.testMode && o.razorpayPaymentId === null && o.razorpayOrderId === null)).toBe(true);
    const from = NOW.getTime() - days(90);
    expect(paid.every((o) => o.createdAt.getTime() > from && o.createdAt.getTime() <= NOW.getTime())).toBe(true);
    expect(paid.every((o) => o.commissionInr + o.creatorShareInr === o.amountInr)).toBe(true);
    const refunded = await db.order.findMany({ where: { offer: { creatorId: creator.id }, status: "REFUNDED" } });
    expect(refunded).toHaveLength(2);
    expect(refunded.every((o) => o.testMode)).toBe(true);
    expect(result.orders).toBe(paid.length + refunded.length);

    // The ledger matches the orders: a SALE row for every paid order, and a refund takes its sale back.
    const share = (orders) => orders.reduce((sum, o) => sum + o.creatorShareInr, 0);
    const sum = async (where) => (await db.ledgerEntry.aggregate({ where: { creatorId: creator.id, ...where }, _sum: { amountInr: true } }))._sum.amountInr;
    expect(share(paid)).toBeGreaterThan(0);
    expect(await sum({ type: "SALE", order: { status: "PAID" } })).toBe(share(paid));
    expect(await sum({ type: "REFUND" })).toBe(-share(refunded));
    expect(await sum({})).toBe(share(paid));
    expect(await db.ledgerEntry.count({ where: { creatorId: creator.id, type: { notIn: ["SALE", "REFUND"] } } })).toBe(0);
    expect(await db.enrollment.count({ where: { orderId: { in: refunded.map((o) => o.id) } } })).toBe(0);

    // The demo student: every published course, some progress, a badge and one certificate
    const enrolled = await db.enrollment.findMany({ where: { userId: student.id }, select: { course: { select: { status: true } } } });
    expect(enrolled).toHaveLength(published.length);
    expect(enrolled.every((e) => e.course.status === "PUBLISHED")).toBe(true);
    expect(await db.lessonProgress.count({ where: { userId: student.id } })).toBeGreaterThanOrEqual(1);
    expect(await db.badgeAward.count({ where: { userId: student.id } })).toBeGreaterThanOrEqual(1);
    expect(await db.certificate.count({ where: { userId: student.id } })).toBe(1);
    expect(await db.pointEvent.count({ where: { userId: student.id } })).toBeGreaterThan(0);

    // Community
    expect(await db.post.count({ where: { creatorId: creator.id } })).toBeGreaterThanOrEqual(1);
    expect(await db.postComment.count({ where: { post: { creatorId: creator.id } } })).toBeGreaterThanOrEqual(1);
    expect(await db.chatMessage.count({ where: { channel: { creatorId: creator.id } } })).toBeGreaterThanOrEqual(1);
    expect(await db.conversation.count({ where: { creatorId: creator.id } })).toBeGreaterThanOrEqual(1);

    // Leaderboard: points for at least 10 people
    const scorers = await db.pointEvent.groupBy({ by: ["userId"], where: { creatorId: creator.id } });
    expect(scorers.length).toBeGreaterThanOrEqual(10);

    // Q&A, automations, affiliates, storefront, coupons, certificate templates
    expect(await db.lessonQuestion.count()).toBe(demoContent.questions.length);
    expect(await db.lessonReply.count()).toBeGreaterThanOrEqual(1);
    expect(await db.emailTemplate.count({ where: { creatorId: creator.id, enabled: true } })).toBe(demoContent.automations.enabled.length);
    expect(await db.affiliate.count({ where: { creatorId: creator.id } })).toBe(demoContent.affiliates.length);
    expect(await db.affiliateSale.count({ where: { affiliate: { creatorId: creator.id } } })).toBeGreaterThanOrEqual(1);
    expect(await db.storefrontSection.count({ where: { creatorId: creator.id } })).toBe(demoContent.storefront.sections.length);
    expect(await db.coupon.count({ where: { creatorId: creator.id } })).toBe(demoContent.coupons.length);
    expect(await db.certificateTemplate.count({ where: { creatorId: creator.id } })).toBe(demoContent.certificates.length);
    expect(await db.offer.count({ where: { creatorId: creator.id } })).toBe(demoContent.offers.length);

    // No payout account that could look verified
    expect(await db.payoutAccount.count({ where: { creatorId: creator.id, status: "VERIFIED" } })).toBe(0);

    // Nothing uploaded yet: every lesson that needs a sample became a text lesson with a note
    const lessons = await db.lesson.findMany({ where: { module: { course: { creatorId: creator.id } } } });
    const contentLessons = demoContent.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons));
    expect(lessons).toHaveLength(contentLessons.length);
    expect(lessons.filter((l) => MEDIA_TYPES.includes(l.type))).toEqual([]);
    expect(lessons.every((l) => !l.videoRef && !l.filePath)).toBe(true);
    const placeholders = lessons.filter((l) => contentLessons.find((c) => c.title === l.title)?.media);
    expect(placeholders.length).toBeGreaterThan(0);
    expect(placeholders.every((l) => l.type === "TEXT" && l.contentHtml)).toBe(true);
    expect(await db.lessonAttachment.count()).toBe(0);
  });

  it("uses the uploaded samples for lessons, attachments and pictures", async () => {
    const lessons = demoContent.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons));
    for (const lesson of lessons.filter((l) => l.media)) {
      if (lesson.type === "VIDEO") media.videos[lesson.media] = { id: `vid-${lesson.media}`, durationSec: 120 };
      else {
        const mime = { AUDIO: "audio/mpeg", IMAGE: "image/jpeg", PDF: "application/pdf" }[lesson.type];
        media.files[lesson.media] = { key: `demo-samples/${lesson.media}`, name: `${lesson.media}.x`, size: 1000, mime, bucket: "private" };
      }
    }
    for (const name of lessons.flatMap((l) => l.attachments ?? [])) {
      media.files[name] = { key: `demo-samples/${name}.pdf`, name: `${name}.pdf`, size: 500, mime: "application/pdf", bucket: "private" };
    }
    if (demoContent.school.avatar) {
      media.files[demoContent.school.avatar] = { key: "demo-samples/avatar.png", name: "avatar.png", size: 10, mime: "image/png", bucket: "public" };
    }

    const accounts = await demoAccounts();
    await seed(accounts);

    const rows = await db.lesson.findMany({ where: { module: { course: { creatorId: accounts.creator.id } } } });
    const videos = rows.filter((l) => l.type === "VIDEO");
    expect(videos.length).toBe(lessons.filter((l) => l.type === "VIDEO").length);
    expect(videos.every((l) => l.videoProvider === "BUNNY_STREAM" && l.videoRef?.startsWith("vid-") && l.videoStatus === "READY" && l.durationSec === 120)).toBe(true);
    const files = rows.filter((l) => ["AUDIO", "IMAGE", "PDF"].includes(l.type));
    expect(files.length).toBe(lessons.filter((l) => ["AUDIO", "IMAGE", "PDF"].includes(l.type)).length);
    expect(files.every((l) => l.filePath?.startsWith("demo-samples/") && l.fileSize === 1000 && l.fileMime)).toBe(true);
    expect(await db.lessonAttachment.count()).toBe(lessons.flatMap((l) => l.attachments ?? []).length);
    if (demoContent.school.avatar) {
      const creator = await db.creator.findUnique({ where: { id: accounts.creator.id } });
      expect(creator.avatarUrl).toMatch(/\/demo-samples\/avatar\.png$/);
    }
  });

  it("uses an image uploaded as \"both\" for a lesson and for the school pictures", async () => {
    const picture = (name, bucket) => ({ key: `demo-samples/${name}.jpg`, name: `${name}.jpg`, size: 2000, mime: "image/jpeg", bucket });
    media.files["shutter-speed-examples"] = picture("shutter-speed-examples", "both");
    media.files["school-avatar"] = picture("school-avatar", "both");
    media.files["school-cover"] = picture("school-cover", "both");
    // A picture that is only in the public store cannot be a lesson; one only in the private store cannot be a picture.
    media.files["golden-hour"] = picture("golden-hour", "public");
    media.files["phone-before-after"] = picture("phone-before-after", "private");

    const accounts = await demoAccounts();
    await seed(accounts);

    const lesson = (title) => db.lesson.findFirst({ where: { title, module: { course: { creatorId: accounts.creator.id } } } });
    const both = await lesson("Shutter speed in practice");
    expect(both.type).toBe("IMAGE");
    expect(both.filePath).toBe("demo-samples/shutter-speed-examples.jpg");
    expect(both.fileMime).toBe("image/jpeg");
    const publicOnly = await lesson("Golden hour, side by side");
    expect(publicOnly.type).toBe("TEXT");
    expect(publicOnly.filePath).toBeNull();
    expect((await lesson("Before and after")).type).toBe("IMAGE");

    const creator = await db.creator.findUnique({ where: { id: accounts.creator.id } });
    expect(creator.avatarUrl).toMatch(/\/demo-samples\/school-avatar\.jpg$/);
    expect(creator.coverUrl).toMatch(/\/demo-samples\/school-cover\.jpg$/);
  });

  it("does not use a private-only image as a picture", async () => {
    media.files["school-avatar"] = { key: "demo-samples/school-avatar.jpg", name: "school-avatar.jpg", size: 2000, mime: "image/jpeg", bucket: "private" };
    const accounts = await demoAccounts();
    await seed(accounts);
    expect((await db.creator.findUnique({ where: { id: accounts.creator.id } })).avatarUrl).toBeNull();
  });

  it("refuses a content file that uses a lesson title twice, before writing anything", async () => {
    const content = structuredClone(demoContent);
    const lessons = content.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons));
    lessons[lessons.length - 1].title = lessons[0].title;
    const accounts = await demoAccounts();
    await expect(seedDemoSchool({ creatorId: accounts.creator.id, studentUserId: accounts.student.id, now: NOW, content })).rejects.toThrow(
      `content.js: lesson title "${lessons[0].title}" is used twice`
    );
    expect(await db.course.count({ where: { creatorId: accounts.creator.id } })).toBe(0);
  });

  it("refuses a content file that uses a student name twice, before writing anything", async () => {
    const content = structuredClone(demoContent);
    content.students[5] = content.students[0];
    const accounts = await demoAccounts();
    await expect(seedDemoSchool({ creatorId: accounts.creator.id, studentUserId: accounts.student.id, now: NOW, content })).rejects.toThrow(
      `content.js: student name "${content.students[0]}" is used twice`
    );
    expect(await db.course.count({ where: { creatorId: accounts.creator.id } })).toBe(0);
    expect(await db.user.count({ where: { email: { startsWith: "student-" } } })).toBe(0);
  });

  it("never touches anyone else's rows", async () => {
    const { creator: real } = await makeCreator();
    const { offer } = await makeOffer(real);
    const buyer = await makeUser();
    await db.order.create({
      data: { offerId: offer.id, userId: buyer.id, buyerName: "Real", buyerEmail: buyer.email, buyerPhone: "9876543210", amountInr: offer.priceInr, status: "PAID" },
    });
    const before = {
      users: await db.user.findMany({ where: { email: { not: { endsWith: "@demo.invalid" } } }, orderBy: { id: "asc" } }),
      creators: await db.creator.findMany({ where: { id: real.id } }),
      orders: await db.order.count(),
    };

    const accounts = await demoAccounts();
    await seed(accounts);
    const demoId = accounts.creator.id;

    expect(await db.user.findMany({ where: { email: { not: { endsWith: "@demo.invalid" } } }, orderBy: { id: "asc" } })).toEqual(before.users);
    expect(await db.creator.findMany({ where: { id: real.id } })).toEqual(before.creators);
    expect(await db.order.count({ where: { offer: { creatorId: { not: demoId } } } })).toBe(before.orders);
    // Everything people did in the demo was done by people on the demo domain.
    const notDemo = { user: { email: { not: { endsWith: "@demo.invalid" } } } };
    for (const model of ["enrollment", "lessonProgress", "certificate", "postComment", "postLike", "postView", "chatMessage", "pointEvent", "badgeAward", "affiliate", "lessonQuestion", "lessonReply"]) {
      expect(await db[model].count({ where: notDemo }), model).toBe(0);
    }
    for (const model of ["course", "offer", "coupon", "post", "channel", "channelGroup", "badge", "pointEvent", "ledgerEntry", "conversation", "storefrontSection", "certificateTemplate", "emailTemplate", "affiliate"]) {
      expect(await db[model].count({ where: { creatorId: { not: demoId } } }), model).toBe(model === "course" || model === "offer" ? 1 : 0);
    }
  });
});
