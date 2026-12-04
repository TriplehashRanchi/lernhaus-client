import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// One sample video is "uploaded" (so it is protected), under a name no lesson uses: the seed does not pick it up, but a
// lesson that points at it must never have it deleted.
const PROTECTED_VIDEO = "sample-video-id";
vi.mock("@/lib/demo/sample-media.json", () => ({ default: { videos: { "unused-sample": { id: "sample-video-id", durationSec: 60 } }, files: {} } }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

import { db } from "@/lib/db";
import { demoContent } from "@/lib/demo/content";
import { demoCreator } from "@/lib/demo/accounts";
import { resetDemo } from "@/lib/demo/reset";
import { seedDemoSchool } from "@/lib/demo/seed";
import { DEMO_CREATOR_EMAIL, DEMO_EMAIL_DOMAIN, DEMO_STUDENT_EMAIL } from "@/lib/demo/constants";
import { makeCreator, makeOffer, makeUser, resetDb } from "../helpers/factory.js";

const NOW = new Date("2026-12-04T06:30:00Z");
const SLOW = 90_000;

beforeEach(resetDb);
afterAll(() => db.$disconnect());

const reset = (deleteMedia = vi.fn()) => resetDemo({ now: NOW, deleteMedia });
const demoUsers = () => db.user.count({ where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } } });

// Rows of the demo student that a reset must replace, not pile up.
async function demoStudentRows() {
  const student = await db.user.findUnique({ where: { email: DEMO_STUDENT_EMAIL } });
  const userId = student.id;
  const [enrollments, orders, progress, certificates, points, badges, channelReads, conversationReads, messages] = await Promise.all([
    db.enrollment.count({ where: { userId } }),
    db.order.count({ where: { userId } }),
    db.lessonProgress.count({ where: { userId } }),
    db.certificate.count({ where: { userId } }),
    db.pointEvent.count({ where: { userId } }),
    db.badgeAward.count({ where: { userId } }),
    db.channelRead.count({ where: { userId } }),
    db.conversationRead.count({ where: { userId } }),
    db.chatMessage.count({ where: { userId } }),
  ]);
  return { enrollments, orders, progress, certificates, points, badges, channelReads, conversationReads, messages };
}

describe("resetDemo", () => {
  it(
    "builds the sample school on a fresh database, with the counts the seed makes",
    async () => {
      // What the seed makes from the same content, for a demo creator set up by hand.
      const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator" } });
      const manual = await db.creator.create({ data: { userId: user.id, slug: demoContent.school.slug, displayName: "x", isDemo: true } });
      const student = await db.user.create({ data: { id: randomUUID(), email: DEMO_STUDENT_EMAIL, name: "Demo Student" } });
      const expected = await seedDemoSchool({ creatorId: manual.id, studentUserId: student.id, now: NOW });
      await resetDb();

      const result = await reset();
      expect({ courses: result.courses, students: result.students, orders: result.orders }).toEqual(expected);

      const creator = await demoCreator();
      expect(creator.isDemo).toBe(true);
      expect(creator.id).toBe(result.creatorId);
      expect(creator.slug).toBe(demoContent.school.slug);
      expect(creator.displayName).toBe(demoContent.school.displayName);
      const creatorUser = await db.user.findUnique({ where: { id: creator.userId } });
      expect(creatorUser.role).toBe("CREATOR");
      expect(await db.user.findUnique({ where: { email: DEMO_STUDENT_EMAIL } })).not.toBeNull();
      expect(await db.order.count({ where: { offer: { creatorId: creator.id } } })).toBe(result.orders);
      expect(await demoUsers()).toBe(result.students + 2);
    },
    SLOW
  );

  it(
    "can run again: same counts, a new creator, nothing doubled, the two accounts kept",
    async () => {
      const first = await reset();
      // Someone left on the demo domain with no tie to a real school (a half-made sample student, say) goes.
      const stray = await makeUser(`Stray@DEMO.invalid`);
      const accounts = await db.user.findMany({ where: { email: { in: [DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL] } }, orderBy: { email: "asc" } });
      const rowsBefore = await demoStudentRows();
      const totals = async () => ({ orders: await db.order.count(), ledger: await db.ledgerEntry.count(), courses: await db.course.count(), posts: await db.post.count() });
      const totalsBefore = await totals();

      const second = await reset();
      expect(second.creatorId).not.toBe(first.creatorId);
      expect({ ...second, creatorId: null }).toEqual({ ...first, creatorId: null });
      expect(await db.creator.count({ where: { isDemo: true } })).toBe(1);
      expect(await db.user.findUnique({ where: { id: stray.id } })).toBeNull();
      expect(await demoUsers()).toBe(40 + 2);
      expect(await db.user.findMany({ where: { email: { in: [DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL] } }, orderBy: { email: "asc" } })).toEqual(
        accounts.map((a) => expect.objectContaining({ id: a.id, email: a.email }))
      );
      // Nothing of the demo student is left over from the first school.
      expect(await demoStudentRows()).toEqual(rowsBefore);
      expect(await totals()).toEqual(totalsBefore);
    },
    SLOW
  );

  it(
    "leaves another creator's school, orders, ledger and students alone",
    async () => {
      const { creator } = await makeCreator();
      const { offer, courses } = await makeOffer(creator);
      const buyer = await makeUser();
      const order = await db.order.create({
        data: { offerId: offer.id, userId: buyer.id, buyerName: "B", buyerEmail: buyer.email, buyerPhone: "9876543210", amountInr: offer.priceInr, commissionInr: 7_495, creatorShareInr: 142_405, status: "PAID", paidAt: NOW },
      });
      await db.enrollment.create({ data: { userId: buyer.id, courseId: courses[0].id, orderId: order.id } });
      await db.ledgerEntry.create({ data: { creatorId: creator.id, type: "SALE", amountInr: 142_405, orderId: order.id, availableAt: NOW } });
      // A real creator can invite any address as an affiliate, a demo one included.
      const invited = await makeUser(`someone@${DEMO_EMAIL_DOMAIN}`);
      const affiliate = await db.affiliate.create({ data: { creatorId: creator.id, userId: invited.id, code: "REALAFF" } });

      await reset();
      await reset();
      expect(await db.affiliate.findUnique({ where: { id: affiliate.id } })).not.toBeNull();
      expect(await db.user.findUnique({ where: { id: invited.id } })).not.toBeNull();

      expect(await db.creator.findUnique({ where: { id: creator.id } })).not.toBeNull();
      expect(await db.course.count({ where: { creatorId: creator.id } })).toBe(1);
      expect(await db.offer.findUnique({ where: { id: offer.id } })).not.toBeNull();
      expect(await db.order.findUnique({ where: { id: order.id } })).toMatchObject({ status: "PAID", userId: buyer.id });
      expect(await db.enrollment.count({ where: { userId: buyer.id, courseId: courses[0].id, orderId: order.id } })).toBe(1);
      expect(await db.ledgerEntry.count({ where: { creatorId: creator.id, orderId: order.id } })).toBe(1);
      expect(await db.user.findUnique({ where: { id: buyer.id } })).not.toBeNull();
    },
    SLOW
  );

  it(
    "keeps a real buyer's account but takes away their demo enrolment, order and ledger",
    async () => {
      await reset();
      const demo = await demoCreator();
      const course = await db.course.findFirst({ where: { creatorId: demo.id, status: "PUBLISHED" }, include: { modules: { include: { lessons: true } } } });
      const offer = await db.offer.findFirst({ where: { creatorId: demo.id, items: { some: { courseId: course.id } } } });
      const buyer = await makeUser("real.person@example.test");
      const order = await db.order.create({
        data: { offerId: offer.id, userId: buyer.id, buyerName: "Real", buyerEmail: buyer.email, buyerPhone: "9876543210", amountInr: offer.priceInr, status: "PAID", testMode: true, paidAt: NOW },
      });
      await db.enrollment.create({ data: { userId: buyer.id, courseId: course.id, orderId: order.id } });
      await db.ledgerEntry.create({ data: { creatorId: demo.id, type: "SALE", amountInr: 100, orderId: order.id, availableAt: NOW } });
      await db.lessonProgress.create({ data: { userId: buyer.id, lessonId: course.modules[0].lessons[0].id } });
      await db.pointEvent.create({ data: { creatorId: demo.id, userId: buyer.id, action: "MANUAL", dedupeKey: "x", points: 5 } });

      await reset();

      expect(await db.user.findUnique({ where: { id: buyer.id } })).not.toBeNull();
      expect(await db.order.findUnique({ where: { id: order.id } })).toBeNull();
      expect(await db.ledgerEntry.count({ where: { orderId: order.id } })).toBe(0);
      expect(await db.enrollment.count({ where: { userId: buyer.id } })).toBe(0);
      expect(await db.lessonProgress.count({ where: { userId: buyer.id } })).toBe(0);
      expect(await db.pointEvent.count({ where: { userId: buyer.id } })).toBe(0);
    },
    SLOW
  );

  it(
    "hands the buyers' uploads to deleteMedia, never the protected samples",
    async () => {
      await reset();
      const demo = await demoCreator();
      const lessons = await db.lesson.findMany({ where: { module: { course: { creatorId: demo.id } } }, take: 3, orderBy: { id: "asc" } });
      await db.lesson.update({ where: { id: lessons[0].id }, data: { type: "VIDEO", videoProvider: "BUNNY_STREAM", videoRef: "buyer-video" } });
      await db.lesson.update({ where: { id: lessons[1].id }, data: { type: "VIDEO", videoProvider: "BUNNY_STREAM", videoRef: PROTECTED_VIDEO } });
      await db.lesson.update({ where: { id: lessons[2].id }, data: { type: "PDF", filePath: "demo-samples/guide.pdf" } });
      await db.lessonAttachment.create({ data: { lessonId: lessons[2].id, name: "a.pdf", filePath: "user-1/lesson/a.pdf", fileSize: 1, fileMime: "application/pdf" } });
      const post = await db.post.findFirst({ where: { creatorId: demo.id } });
      await db.postImage.create({ data: { postId: post.id, url: "https://files.example.test/user-1/post-1.png", position: 9 } });
      await db.postImage.create({ data: { postId: post.id, url: "https://files.example.test/demo-samples/cover.png", position: 10 } });
      const conversation = await db.conversation.findFirst({ where: { creatorId: demo.id } });
      await db.chatMessage.create({ data: { conversationId: conversation.id, userId: conversation.studentId, attachmentPath: "chat/file.png" } });
      const question = await db.lessonQuestion.findFirst({ where: { lesson: { module: { course: { creatorId: demo.id } } } } });
      await db.lessonQuestion.update({ where: { id: question.id }, data: { imageUrl: "https://files.example.test/user-2/q.png" } });

      const deleteMedia = vi.fn();
      await reset(deleteMedia);

      expect(deleteMedia).toHaveBeenCalledTimes(1);
      const [media] = deleteMedia.mock.calls[0];
      expect(media.videos).toEqual(["buyer-video"]);
      expect(media.privateKeys.sort()).toEqual(["chat/file.png", "user-1/lesson/a.pdf"]);
      expect(media.publicUrls).toEqual(expect.arrayContaining(["https://files.example.test/user-1/post-1.png", "https://files.example.test/user-2/q.png"]));
      expect(media.publicUrls.some((u) => u.includes("demo-samples/"))).toBe(false);
    },
    SLOW
  );

  it(
    "finishes even when deleting the media fails",
    async () => {
      await reset();
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const result = await reset(
        vi.fn(async () => {
          throw new Error("storage down");
        })
      );
      expect(error).toHaveBeenCalled();
      error.mockRestore();
      expect(result.courses).toBe(demoContent.courses.length);
    },
    SLOW
  );

  it(
    "finishes a reset that stopped half way",
    async () => {
      await reset();
      // Stopped right after the old school was deleted: the sample students are still there, the creator is gone.
      const demo = await demoCreator();
      await db.ledgerEntry.deleteMany({ where: { creatorId: demo.id } });
      await db.order.deleteMany({ where: { offer: { creatorId: demo.id } } });
      await db.creator.delete({ where: { id: demo.id } });
      expect(await demoCreator()).toBeNull();

      const result = await reset();
      expect(result.courses).toBe(demoContent.courses.length);
      expect(await demoUsers()).toBe(40 + 2);

      // Stopped right after the new creator was made, before the seed ran.
      await db.ledgerEntry.deleteMany({ where: { creatorId: result.creatorId } });
      await db.order.deleteMany({ where: { offer: { creatorId: result.creatorId } } });
      await db.creator.delete({ where: { id: result.creatorId } });
      const user = await db.user.findUnique({ where: { email: DEMO_CREATOR_EMAIL } });
      await db.creator.create({ data: { userId: user.id, slug: demoContent.school.slug, displayName: "half", isDemo: true } });

      const again = await reset();
      expect({ ...again, creatorId: null }).toEqual({ ...result, creatorId: null });
      expect(await db.creator.count({ where: { isDemo: true } })).toBe(1);
    },
    SLOW
  );

  it("refuses to wipe a creator on the demo address that is not flagged as the demo", async () => {
    const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Not the demo" } });
    const creator = await db.creator.create({ data: { userId: user.id, slug: "someone", displayName: "Someone" } });
    await expect(reset()).rejects.toThrow(/demo/i);
    expect(await db.creator.findUnique({ where: { id: creator.id } })).not.toBeNull();
  });
});
