import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { reconcileOrders } from "@/lib/reconcile";
import { fetchOrderPayments } from "@/lib/razorpay";
import { resetDb, makeCreator, makeOffer, makePendingOrder } from "../helpers/factory.js";

// Razorpay is replaced: each test says which payments it "has" for an order.
vi.mock("@/lib/razorpay", () => ({ paymentsConfigured: () => true, fetchOrderPayments: vi.fn() }));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { createUser: async () => ({ data: { user: { id: randomUUID() } }, error: null }) } } }),
}));

beforeEach(async () => {
  await resetDb();
  vi.mocked(fetchOrderPayments).mockReset();
});
afterAll(() => db.$disconnect());

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000);

async function unpaidOrder(createdAt = minutesAgo(30)) {
  const { creator } = await makeCreator();
  const { offer } = await makeOffer(creator, { priceInr: 99_900 });
  const order = await makePendingOrder(offer);
  return db.order.update({ where: { id: order.id }, data: { createdAt } });
}

describe("the missed-payment check", () => {
  it("completes an order that Razorpay says was paid", async () => {
    const order = await unpaidOrder();
    vi.mocked(fetchOrderPayments).mockResolvedValue([{ id: "pay_9", status: "captured", amount: 99_900 }]);

    const result = await reconcileOrders();

    expect(result).toMatchObject({ checked: 1, completed: 1, failed: 0 });
    expect(await db.order.findUnique({ where: { id: order.id } })).toMatchObject({ status: "PAID", razorpayPaymentId: "pay_9" });
    expect(await db.ledgerEntry.count()).toBe(1);
  });

  it("leaves it alone when the payment failed or the amount is different", async () => {
    const order = await unpaidOrder();
    vi.mocked(fetchOrderPayments).mockResolvedValue([
      { id: "pay_a", status: "failed", amount: 99_900 },
      { id: "pay_b", status: "captured", amount: 100 },
    ]);

    const result = await reconcileOrders();

    expect(result).toMatchObject({ checked: 1, completed: 0 });
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("CREATED");
  });

  it("skips orders that are too new or older than 7 days", async () => {
    await unpaidOrder(minutesAgo(1));
    await unpaidOrder(minutesAgo(8 * 24 * 60));

    const result = await reconcileOrders();

    expect(result.checked).toBe(0);
    expect(fetchOrderPayments).not.toHaveBeenCalled();
  });

  it("is harmless to run twice", async () => {
    await unpaidOrder();
    vi.mocked(fetchOrderPayments).mockResolvedValue([{ id: "pay_9", status: "captured", amount: 99_900 }]);

    await reconcileOrders();
    const second = await reconcileOrders();

    expect(second.checked).toBe(0);
    expect(await db.ledgerEntry.count()).toBe(1);
  });
});
