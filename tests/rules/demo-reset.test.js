import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// One sample video is "uploaded" (so it is protected), under a name no lesson uses: the seed does not pick it up, but a
// lesson that points at it must never have it deleted.
const PROTECTED_VIDEO = "sample-video-id";
vi.mock("@/lib/demo/sample-media.json", () => ({ default: { videos: { "unused-sample": { id: "sample-video-id", durationSec: 60 } }, files: {} } }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());
// The owner replaces content.js with the real school, so these tests read a fixed copy of the first content.
vi.mock("@/lib/demo/content", () => import("../fixtures/demo-content.js"));

// R2 in memory: bucket name -> Map(key -> last modified). Lists come back two keys a page, so paging is exercised.
const r2 = vi.hoisted(() => ({ buckets: { "private-bucket": new Map(), "public-bucket": new Map() }, deleteSizes: [] }));
vi.mock("@aws-sdk/client-s3", async (importOriginal) => {
  const real = await importOriginal();
  class S3Client {
    async send(command) {
      const bucket = r2.buckets[command.input.Bucket];
      if (command instanceof real.ListObjectsV2Command) {
        const keys = [...bucket.keys()].filter((k) => k.startsWith(command.input.Prefix)).sort();
        const start = Number(command.input.ContinuationToken ?? 0);
        const more = start + 2 < keys.length;
        return { Contents: keys.slice(start, start + 2).map((Key) => ({ Key, LastModified: bucket.get(Key) })), IsTruncated: more, NextContinuationToken: more ? String(start + 2) : undefined };
      }
      if (command instanceof real.DeleteObjectsCommand) {
        const objects = command.input.Delete.Objects;
        r2.deleteSizes.push(objects.length);
        if (objects.length > 1000) throw new Error("MalformedXML: more than 1000 objects");
        for (const o of objects) bucket.delete(o.Key);
        return {};
      }
      throw new Error(`unexpected ${command.constructor.name}`);
    }
  }
  return { ...real, S3Client };
});
process.env.R2_PRIVATE_BUCKET = "private-bucket";
process.env.R2_PUBLIC_BUCKET = "public-bucket";

import { db } from "@/lib/db";
import { demoContent } from "@/lib/demo/content";
import { demoCreator } from "@/lib/demo/accounts";
import { resetDemo } from "@/lib/demo/reset";
import { seedDemoSchool } from "@/lib/demo/seed";
import { deletePrivate, publicUrl } from "@/lib/r2";
import { DEMO_CREATOR_EMAIL, DEMO_EMAIL_DOMAIN, DEMO_STUDENT_EMAIL } from "@/lib/demo/constants";
import { makeCreator, makeOffer, makeUser, resetDb } from "../helpers/factory.js";

const NOW = new Date("2026-12-04T06:30:00Z");
const SLOW = 90_000;

beforeEach(async () => {
  await resetDb();
  for (const bucket of Object.values(r2.buckets)) bucket.clear();
  r2.deleteSizes.length = 0;
});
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
      // A sample student left over from an older seed goes; another demo-domain address is not the seed's and stays.
      const stray = await makeUser(`Student-999@DEMO.invalid`);
      const visitor = await makeUser(`visitor@${DEMO_EMAIL_DOMAIN}`);
      const accounts = await db.user.findMany({ where: { email: { in: [DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL] } }, orderBy: { email: "asc" } });
      const rowsBefore = await demoStudentRows();
      const totals = async () => ({ orders: await db.order.count(), ledger: await db.ledgerEntry.count(), courses: await db.course.count(), posts: await db.post.count() });
      const totalsBefore = await totals();

      const second = await reset();
      expect(second.creatorId).not.toBe(first.creatorId);
      expect({ ...second, creatorId: null }).toEqual({ ...first, creatorId: null });
      expect(await db.creator.count({ where: { isDemo: true } })).toBe(1);
      expect(await db.user.findUnique({ where: { id: stray.id } })).toBeNull();
      expect(await db.user.findUnique({ where: { id: visitor.id } })).not.toBeNull();
      expect(await demoUsers()).toBe(demoContent.students.length + 2 + 1);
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
      // A real creator can invite any address as an affiliate, even one shaped like a sample student's.
      const invited = await makeUser(`student-77@${DEMO_EMAIL_DOMAIN}`);
      const affiliate = await db.affiliate.create({ data: { creatorId: creator.id, userId: invited.id, code: "REALAFF" } });
      // Someone else on the demo domain with points in the real school.
      const fan = await makeUser(`someone@${DEMO_EMAIL_DOMAIN}`);
      const points = await db.pointEvent.create({ data: { creatorId: creator.id, userId: fan.id, action: "MANUAL", dedupeKey: "real", points: 10 } });

      await reset();
      await reset();
      expect(await db.affiliate.findUnique({ where: { id: affiliate.id } })).not.toBeNull();
      expect(await db.user.findUnique({ where: { id: invited.id } })).not.toBeNull();
      expect(await db.user.findUnique({ where: { id: fan.id } })).not.toBeNull();
      expect(await db.pointEvent.findUnique({ where: { id: points.id } })).not.toBeNull();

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
      expect(await demoUsers()).toBe(demoContent.students.length + 2);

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

  it(
    "checks content.js before deleting anything: a typo leaves yesterday's school as it was",
    async () => {
      const first = await reset();
      const school = async () => ({
        creator: (await demoCreator())?.id,
        courses: await db.course.count({ where: { creatorId: first.creatorId } }),
        orders: await db.order.count({ where: { offer: { creatorId: first.creatorId } } }),
        users: await demoUsers(),
      });
      const before = await school();

      const content = structuredClone(demoContent);
      const lessons = content.courses.flatMap((c) => c.sections.flatMap((s) => s.lessons));
      lessons[lessons.length - 1].title = lessons[0].title;
      const deleteMedia = vi.fn();
      await expect(resetDemo({ now: NOW, deleteMedia, content })).rejects.toThrow(`content.js: lesson title "${lessons[0].title}" is used twice`);

      expect(await school()).toEqual(before);
      expect(deleteMedia).not.toHaveBeenCalled();
      // The failed run let go of its lease.
      expect((await reset()).courses).toBe(demoContent.courses.length);
    },
    SLOW
  );

  it(
    "clears the phone numbers visitors typed into the two demo accounts",
    async () => {
      await reset();
      await db.user.updateMany({ where: { email: { in: [DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL] } }, data: { phone: "+919876543210" } });
      await reset();
      const accounts = await db.user.findMany({ where: { email: { in: [DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL] } }, select: { phone: true } });
      expect(accounts).toEqual([{ phone: null }, { phone: null }]);
    },
    SLOW
  );

  it("refuses to wipe a creator on the demo address that is not flagged as the demo", async () => {
    const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Not the demo" } });
    const creator = await db.creator.create({ data: { userId: user.id, slug: "someone", displayName: "Someone" } });
    await expect(reset()).rejects.toThrow(/demo/i);
    expect(await db.creator.findUnique({ where: { id: creator.id } })).not.toBeNull();
  });

  it(
    "deletes nothing when a real creator holds the demo slug, and runs again once it is free",
    async () => {
      await reset();
      // The demo school is still on an older slug when content.js moves to one a real creator already has.
      const demo = await demoCreator();
      await db.creator.update({ where: { id: demo.id }, data: { slug: "old-demo-slug" } });
      const { creator: real } = await makeCreator();
      await db.creator.update({ where: { id: real.id }, data: { slug: demoContent.school.slug } });
      const before = { courses: await db.course.count({ where: { creatorId: demo.id } }), orders: await db.order.count({ where: { offer: { creatorId: demo.id } } }), users: await demoUsers() };

      await expect(reset()).rejects.toThrow(`The demo slug ${demoContent.school.slug} belongs to another creator`);
      expect(await demoCreator()).toMatchObject({ id: demo.id, isDemo: true });
      expect({ courses: await db.course.count({ where: { creatorId: demo.id } }), orders: await db.order.count({ where: { offer: { creatorId: demo.id } } }), users: await demoUsers() }).toEqual(before);
      expect(await db.creator.findUnique({ where: { id: real.id } })).toMatchObject({ slug: demoContent.school.slug });

      // The failed run let go of its lease.
      await db.creator.update({ where: { id: real.id }, data: { slug: "real-school" } });
      expect((await reset()).courses).toBe(demoContent.courses.length);
    },
    SLOW
  );

  it(
    "runs one reset at a time",
    async () => {
      await reset();
      const results = await Promise.allSettled([reset(), reset()]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const rejected = results.filter((r) => r.status === "rejected");
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason.message).toBe("A demo reset is already running");

      expect(await db.creator.count({ where: { isDemo: true } })).toBe(1);
      expect(await demoUsers()).toBe(demoContent.students.length + 2);
      const demo = await demoCreator();
      expect(await db.course.count({ where: { creatorId: demo.id } })).toBe(demoContent.courses.length);
      // Released at the end, so the next one runs.
      await reset();
    },
    SLOW
  );

  it(
    "sweeps the demo accounts' upload folders, keeping the samples, new files and everyone else's",
    async () => {
      await reset();
      const demo = await demoCreator();
      const student = await db.user.findUnique({ where: { email: DEMO_STUDENT_EMAIL } });
      const { user: realUser } = await makeCreator();
      const channel = await db.channel.findFirst({ where: { creatorId: demo.id } });
      const old = new Date(Date.now() - 60 * 60 * 1000);
      const priv = r2.buckets["private-bucket"];
      const pub = r2.buckets["public-bucket"];
      for (const key of [`${demo.userId}/course/lesson/a.pdf`, `${demo.userId}/course/lesson/b.pdf`, `${demo.userId}/course/lesson/att-c.pdf`, `chat/channel/${channel.id}/x.png`]) priv.set(key, old);
      for (const key of [`${demo.userId}/badge-1.png`, `${demo.userId}/lesson-image-2.png`, `${student.id}/question-3.png`]) pub.set(key, old);
      // Kept: the shared samples, a real creator's files, a file uploaded while the reset runs, the student's own avatar.
      priv.set("demo-samples/guide.pdf", old);
      priv.set(`${realUser.id}/course/lesson/real.pdf`, old);
      priv.set(`${demo.userId}/course/lesson/just-uploaded.pdf`, new Date(Date.now() + 60 * 60 * 1000));
      pub.set("demo-samples/cover.png", old);
      pub.set(`${realUser.id}/avatar-1.png`, old);
      pub.set(`${student.id}/avatar-4.png`, old);
      await db.user.update({ where: { id: student.id }, data: { avatarUrl: publicUrl(`${student.id}/avatar-4.png`) } });

      await resetDemo({ now: NOW });

      expect([...priv.keys()].sort()).toEqual([`${demo.userId}/course/lesson/just-uploaded.pdf`, `${realUser.id}/course/lesson/real.pdf`, "demo-samples/guide.pdf"].sort());
      expect([...pub.keys()].sort()).toEqual([`${realUser.id}/avatar-1.png`, `${student.id}/avatar-4.png`, "demo-samples/cover.png"].sort());
    },
    SLOW
  );

  it("deletes more than 1000 files in batches R2 accepts", async () => {
    const keys = Array.from({ length: 2500 }, (_, i) => `someone/file-${i}`);
    for (const key of keys) r2.buckets["private-bucket"].set(key, new Date());
    await deletePrivate(keys);
    expect(r2.deleteSizes).toEqual([1000, 1000, 500]);
    expect(r2.buckets["private-bucket"].size).toBe(0);
  });
});
