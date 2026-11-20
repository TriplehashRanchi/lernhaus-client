import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { completePaidOrder, refundOrder } from "@/lib/fulfil";
import { sendAccessEmail } from "@/lib/purchase-email";
import { creatorBalance } from "@/lib/payments";
import { resetDb, makeCreator, makeOffer, makePendingOrder, makeUser, days } from "../helpers/factory.js";

// Outside services are replaced: no real emails, no real Supabase accounts.
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
// Behaves like Supabase: one auth account per email; a second createUser for the same email fails,
// and generateLink returns the account that already exists.
vi.mock("@/lib/supabase/admin", () => {
  const accounts = new Map();
  return {
    createAdminClient: () => ({
      auth: {
        admin: {
          createUser: async ({ email }) => {
            if (accounts.has(email)) return { data: null, error: new Error("already registered") };
            const id = randomUUID();
            accounts.set(email, id);
            return { data: { user: { id } }, error: null };
          },
          generateLink: async ({ email }) => ({ data: { user: accounts.has(email) ? { id: accounts.get(email) } : null } }),
        },
      },
    }),
  };
});



beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
});
afterAll(() => db.$disconnect());

describe("completing a paid order", () => {
  it("marks it paid, splits the money 5% / 95% and gives access", async () => {
    const { creator } = await makeCreator();
    const { offer, courses } = await makeOffer(creator, { priceInr: 149_900, courses: 2 });
    const order = await makePendingOrder(offer);

    const result = await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    expect(result.claimed).toBe(true);
    const paid = await db.order.findUnique({ where: { id: order.id } });
    expect(paid).toMatchObject({ status: "PAID", razorpayPaymentId: "pay_1", commissionInr: 7_495, creatorShareInr: 142_405 });
    expect(paid.commissionInr + paid.creatorShareInr).toBe(149_900);

    const enrolled = await db.enrollment.findMany({ where: { userId: paid.userId } });
    expect(enrolled.map((e) => e.courseId).sort()).toEqual(courses.map((c) => c.id).sort());
    expect(sendAccessEmail).toHaveBeenCalledTimes(1);
  });

  it("puts the creator's share in the ledger, withdrawable after 7 days", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const order = await makePendingOrder(offer);

    await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    const [sale] = await db.ledgerEntry.findMany({ where: { creatorId: creator.id } });
    const paid = await db.order.findUnique({ where: { id: order.id } });
    expect(sale).toMatchObject({ type: "SALE", amountInr: 142_405, orderId: order.id });
    expect(sale.availableAt.getTime() - paid.paidAt.getTime()).toBe(days(7));

    const now = await creatorBalance(creator.id, new Date());
    expect(now).toMatchObject({ total: 142_405, available: 0, pending: 142_405 });
    const later = await creatorBalance(creator.id, new Date(Date.now() + days(8)));
    expect(later).toMatchObject({ available: 142_405, pending: 0 });
  });

  it("happens exactly once when the browser and the webhook arrive together", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const order = await makePendingOrder(offer);

    const results = await Promise.all([
      completePaidOrder({ orderId: order.id, paymentId: "pay_1" }),
      completePaidOrder({ orderId: order.id, paymentId: "pay_1" }),
      completePaidOrder({ orderId: order.id, paymentId: "pay_1" }),
    ]);

    expect(results.filter((r) => r.claimed)).toHaveLength(1);
    expect(await db.ledgerEntry.count({ where: { orderId: order.id } })).toBe(1);
    expect(await db.enrollment.count()).toBe(1);
    expect(sendAccessEmail).toHaveBeenCalledTimes(1);
  });

  it("uses the existing account when the buyer already has one", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const student = await makeUser("already@example.test");
    const order = await makePendingOrder(offer, { email: "already@example.test" });

    const result = await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    expect(result.created).toBe(false);
    expect((await db.order.findUnique({ where: { id: order.id } })).userId).toBe(student.id);
  });

  it("does nothing for an order that was already refunded", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const order = await makePendingOrder(offer);
    await db.order.update({ where: { id: order.id }, data: { status: "REFUNDED" } });

    const result = await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    expect(result.refunded).toBe(true);
    expect(await db.ledgerEntry.count()).toBe(0);
    expect(await db.enrollment.count()).toBe(0);
  });
});

describe("refunding an order", () => {
  async function paidOrder(creator, offer, email) {
    const order = await makePendingOrder(offer, { email });
    await completePaidOrder({ orderId: order.id, paymentId: `pay_${order.id}` });
    return db.order.findUnique({ where: { id: order.id } });
  }

  it("takes back access and the creator's share; the balance returns to zero", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const order = await paidOrder(creator, offer);

    const result = await refundOrder({ paymentId: order.razorpayPaymentId });

    expect(result.changed).toBe(true);
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("REFUNDED");
    expect(await db.enrollment.count({ where: { userId: order.userId } })).toBe(0);
    const refund = await db.ledgerEntry.findFirst({ where: { orderId: order.id, type: "REFUND" } });
    expect(refund.amountInr).toBe(-142_405);
    const balance = await creatorBalance(creator.id, new Date(Date.now() + days(30)));
    expect(balance).toMatchObject({ total: 0, available: 0 });
  });

  it("is safe to receive twice", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const order = await paidOrder(creator, offer);

    const [a, b] = await Promise.all([refundOrder({ paymentId: order.razorpayPaymentId }), refundOrder({ paymentId: order.razorpayPaymentId })]);

    expect([a.changed, b.changed].filter(Boolean)).toHaveLength(1);
    expect(await db.ledgerEntry.count({ where: { orderId: order.id, type: "REFUND" } })).toBe(1);
  });

  it("keeps access to a course that another paid order also covers", async () => {
    const { creator } = await makeCreator();
    const { offer: single, courses } = await makeOffer(creator);
    const bundle = await db.offer.create({
      data: { creatorId: creator.id, slug: "bundle", title: "Bundle", priceInr: 299_900, status: "PUBLISHED", items: { create: [{ courseId: courses[0].id }] } },
    });
    const first = await paidOrder(creator, single, "both@example.test");
    await paidOrder(creator, bundle, "both@example.test");

    await refundOrder({ paymentId: first.razorpayPaymentId });

    const still = await db.enrollment.findMany({ where: { userId: first.userId } });
    expect(still).toHaveLength(1);
    expect(still[0].courseId).toBe(courses[0].id);
  });
});
