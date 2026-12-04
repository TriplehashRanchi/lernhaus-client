import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { RESERVED_SLUGS } from "@/lib/slug";
import { DEMO_EMAIL_DOMAIN, DEMO_MEDIA_PREFIX, DEMO_STUDENT_EMAIL, isDemoEmail, sampleStudentEmail } from "@/lib/demo/constants";
import { runAutomations, setEnabled } from "@/lib/automations";
import { startCheckout } from "@/app/c/actions";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

// There is no real request in a test, so waiting for one does nothing.
vi.mock("next/server", async (original) => ({ ...(await original()), connection: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("@/lib/razorpay", () => ({
  paymentsConfigured: () => true,
  publicKeyId: () => "rzp_test_key",
  createRazorpayOrder: async () => ({ id: "order_demo_guard" }),
  verifyPaymentSignature: () => true,
  orderMode: (o) => (o.testMode ? "test" : "live"),
  fetchOrderPayments: async () => [],
}));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("demo addresses", () => {
  it("recognises the reserved domain, in any case, and nothing else", () => {
    expect(isDemoEmail("Demo-Creator@DEMO.invalid")).toBe(true);
    expect(isDemoEmail("a@example.com")).toBe(false);
    expect(isDemoEmail("x@notdemo.invalid")).toBe(false);
    expect(isDemoEmail(undefined)).toBe(false);
  });

  it("builds sample student addresses on the reserved domain", () => {
    expect(sampleStudentEmail(3)).toBe(`student-3@${DEMO_EMAIL_DOMAIN}`);
    expect(isDemoEmail(sampleStudentEmail(3))).toBe(true);
    expect(DEMO_MEDIA_PREFIX).toBe("demo-samples/");
  });

  it("never sends to a demo address, and says it was skipped rather than failed", async () => {
    const saved = { host: process.env.SMTP_HOST };
    delete process.env.SMTP_HOST; // SMTP unset: the demo check must come first
    try {
      expect(await sendEmail({ to: "student-3@demo.invalid", subject: "s", text: "t" })).toEqual({ ok: true, skipped: "demo address" });
    } finally {
      if (saved.host !== undefined) process.env.SMTP_HOST = saved.host;
    }
  });

  it("keeps the word demo for the demo school", () => {
    expect(RESERVED_SLUGS.has("demo")).toBe(true);
    expect(RESERVED_SLUGS.has("academy-demo")).toBe(true);
  });

  it("cannot be used to buy, and says so in demo words", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    // A made-up demo address, and the demo student's own (filled in when they are signed in).
    for (const email of ["x@demo.invalid", DEMO_STUDENT_EMAIL]) {
      const res = await startCheckout(offer.id, { name: "A B", email, phone: "+919876543210" });
      expect(res.error, email).toBe("The demo accounts can't be used to buy. Please use a different email address.");
      expect(res.fieldErrors.email, email).toBe(res.error);
    }
    expect(await db.order.count()).toBe(0);
  });

  it("still tells a creator's email it is for a creator account", async () => {
    const { creator, user } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const res = await startCheckout(offer.id, { name: "A B", email: user.email, phone: "+919876543210" });
    expect(res.fieldErrors.email).toMatch(/creator or admin account/);
  });
});

describe("automatic emails and the demo school", () => {
  // A creator whose NOT_STARTED email is on, with one student who joined 4 days ago.
  async function creatorWithStudent({ demo }) {
    const { creator } = await makeCreator();
    if (demo) await db.creator.update({ where: { id: creator.id }, data: { isDemo: true } });
    const { courses } = await makeOffer(creator);
    const student = await makeUser();
    await db.enrollment.create({ data: { userId: student.id, courseId: courses[0].id, createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000) } });
    await setEnabled(creator.id, "NOT_STARTED", true, new Date(Date.now() - 100 * 24 * 60 * 60 * 1000));
    // Needs a lesson to be "not started" on.
    const section = await db.module.create({ data: { courseId: courses[0].id, title: "S", position: 0 } });
    await db.lesson.create({ data: { moduleId: section.id, title: "L", position: 0 } });
    return student;
  }

  it("sends nothing for a demo creator", async () => {
    await creatorWithStudent({ demo: true });
    const send = vi.fn(async () => ({ ok: true }));
    expect(await runAutomations({ send })).toMatchObject({ sent: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("still sends for a normal creator", async () => {
    const student = await creatorWithStudent({ demo: false });
    const send = vi.fn(async () => ({ ok: true }));
    expect(await runAutomations({ send })).toMatchObject({ sent: 1 });
    expect(send.mock.calls.map(([m]) => m.to)).toEqual([student.email]);
  });
});
