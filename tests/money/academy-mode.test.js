import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { completePaidOrder, refundOrder } from "@/lib/fulfil";
import { commissionPercent } from "@/lib/payments";
import { resetDb, makeCreator, makeOffer, makePendingOrder } from "../helpers/factory.js";

// An academy (white-label) is paid straight into its own Razorpay account: the platform takes no
// commission and keeps no earnings ledger for it.

const mode = vi.hoisted(() => ({ academy: true }));
vi.mock("@/lib/site", async (importOriginal) => ({ ...(await importOriginal()), isAcademy: () => mode.academy }));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(async () => {
  await resetDb();
  mode.academy = true;
});
afterAll(() => db.$disconnect());

describe("academy mode money", () => {
  it("takes no commission", () => {
    expect(commissionPercent()).toBe(0);
  });

  it("a sale keeps the whole amount with the school and writes no ledger entry", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 99_900 });
    const order = await makePendingOrder(offer);

    await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    const paid = await db.order.findUnique({ where: { id: order.id } });
    expect(paid).toMatchObject({ status: "PAID", commissionInr: 0, creatorShareInr: 99_900 });
    expect(await db.ledgerEntry.count()).toBe(0);
    expect(await db.enrollment.count({ where: { orderId: order.id } })).toBe(1);
  });

  it("a refund from the Razorpay dashboard takes access back and still writes no ledger entry", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 99_900 });
    const order = await makePendingOrder(offer);
    await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    const result = await refundOrder({ paymentId: "pay_1" });

    expect(result.changed).toBe(true);
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("REFUNDED");
    expect(await db.enrollment.count({ where: { orderId: order.id } })).toBe(0);
    expect(await db.ledgerEntry.count()).toBe(0);
  });

  it("the marketplace still records the creator's share", async () => {
    mode.academy = false;
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 99_900 });
    const order = await makePendingOrder(offer);

    await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    expect(commissionPercent()).toBe(5);
    expect(await db.ledgerEntry.count()).toBe(1);
  });
});
