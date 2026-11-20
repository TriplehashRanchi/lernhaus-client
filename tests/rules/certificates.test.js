import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { backfillCertificates, issueCertificateIfComplete, newCertificateCode, revokeCertificates, studentDisplayName } from "@/lib/certificates";
import { refundOrder } from "@/lib/fulfil";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

// A course with `lessons` lessons, a student enrolled in it, and (optionally) a certificate design.
async function setup({ lessons = 2, template = true } = {}) {
  const { creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "c-" + Math.random().toString(36).slice(2, 8), title: "Aquascaping", status: "PUBLISHED" } });
  const mod = await db.module.create({ data: { courseId: course.id, title: "Intro", position: 0 } });
  const list = [];
  for (let i = 0; i < lessons; i++) list.push(await db.lesson.create({ data: { moduleId: mod.id, title: "L" + i, position: i, type: "TEXT" } }));
  const student = await makeUser();
  await db.enrollment.create({ data: { userId: student.id, courseId: course.id } });
  if (template) await db.certificateTemplate.create({ data: { creatorId: creator.id, courseId: course.id, title: "Certificate<br>of Completion", body: "Well done" } });
  return { creator, course, list, student };
}
const finish = (userId, lessonId) => db.lessonProgress.create({ data: { userId, lessonId } });

describe("certificates", () => {
  it("is issued only when every lesson is done", async () => {
    const { course, list, student } = await setup();
    await finish(student.id, list[0].id);
    expect(await issueCertificateIfComplete(student.id, course.id)).toBeNull();

    await finish(student.id, list[1].id);
    const cert = await issueCertificateIfComplete(student.id, course.id);
    expect(cert).toMatchObject({ studentName: "Test Student", courseTitle: "Aquascaping", body: "Well done" });
    expect(cert.code).toMatch(/^CP-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });

  it("is issued once, even when asked twice at the same moment", async () => {
    const { course, list, student } = await setup();
    for (const l of list) await finish(student.id, l.id);

    const [a, b] = await Promise.all([issueCertificateIfComplete(student.id, course.id), issueCertificateIfComplete(student.id, course.id)]);

    expect(a.code).toBe(b.code);
    expect(await db.certificate.count()).toBe(1);
  });

  it("is not issued when the creator has no certificate, or has paused it", async () => {
    const none = await setup({ template: false });
    for (const l of none.list) await finish(none.student.id, l.id);
    expect(await issueCertificateIfComplete(none.student.id, none.course.id)).toBeNull();

    const paused = await setup();
    await db.certificateTemplate.update({ where: { courseId: paused.course.id }, data: { active: false } });
    for (const l of paused.list) await finish(paused.student.id, l.id);
    expect(await issueCertificateIfComplete(paused.student.id, paused.course.id)).toBeNull();
  });

  it("keeps its wording when the creator edits the design later", async () => {
    const { course, list, student } = await setup();
    for (const l of list) await finish(student.id, l.id);
    const cert = await issueCertificateIfComplete(student.id, course.id);

    await db.certificateTemplate.update({ where: { courseId: course.id }, data: { body: "New wording" } });

    expect((await db.certificate.findUnique({ where: { id: cert.id } })).body).toBe("Well done");
  });

  it("keeps the design the creator chose when it was issued", async () => {
    const { course, list, student } = await setup();
    await db.certificateTemplate.update({ where: { courseId: course.id }, data: { design: "gold" } });
    for (const l of list) await finish(student.id, l.id);
    const cert = await issueCertificateIfComplete(student.id, course.id);

    await db.certificateTemplate.update({ where: { courseId: course.id }, data: { design: "mint" } });

    expect(cert.design).toBe("gold");
    expect((await db.certificate.findUnique({ where: { id: cert.id } })).design).toBe("gold");
  });

  it("is given to students who finished before the design existed", async () => {
    const { creator, course, list, student } = await setup({ template: false });
    for (const l of list) await finish(student.id, l.id);
    await db.certificateTemplate.create({ data: { creatorId: creator.id, courseId: course.id, title: "Certificate", body: "Well done" } });

    expect(await backfillCertificates(course.id)).toBe(1);
    expect(await db.certificate.count()).toBe(1);
  });

  it("is revoked when the order is refunded", async () => {
    const { creator, course, list, student } = await setup();
    const offer = await db.offer.create({ data: { creatorId: creator.id, slug: "o1", title: "O", priceInr: 99_900, status: "PUBLISHED", items: { create: [{ courseId: course.id, position: 0 }] } } });
    const order = await db.order.create({
      data: { offerId: offer.id, userId: student.id, buyerName: "S", buyerEmail: student.email, buyerPhone: "9876543210", amountInr: 99_900, status: "PAID", razorpayOrderId: "order_1", razorpayPaymentId: "pay_1" },
    });
    await db.enrollment.update({ where: { userId_courseId: { userId: student.id, courseId: course.id } }, data: { orderId: order.id } });
    for (const l of list) await finish(student.id, l.id);
    await issueCertificateIfComplete(student.id, course.id);

    await refundOrder({ paymentId: "pay_1" });

    const cert = await db.certificate.findFirst();
    expect(cert.revokedAt).not.toBeNull();
  });

  it("makes readable codes and a fallback name", () => {
    expect(newCertificateCode()).toMatch(/^CP-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(studentDisplayName({ name: "  ", email: "asha.rao@example.com" })).toBe("Asha Rao");
    expect(typeof revokeCertificates).toBe("function");
  });
});
