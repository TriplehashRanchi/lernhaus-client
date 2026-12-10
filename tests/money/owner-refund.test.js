import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// On an academy the money is in the school's own Razorpay account, so the school's owner refunds
// their own orders from the dashboard. Only the owner, only their own paid orders.

const state = vi.hoisted(() => ({ academy: true, who: null }));
vi.mock("@/lib/site", async (importOriginal) => ({ ...(await importOriginal()), isAcademy: () => state.academy }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("@/lib/auth", async () => {
  const { redirect } = await import("next/navigation");
  return {
    requireOwner: vi.fn(async () => {
      if (state.who.member) redirect("/dashboard/no-access");
      return state.who;
    }),
  };
});
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(async () => ({ id: "admin" })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/razorpay", () => ({
  orderMode: (order) => (order?.testMode ? "test" : "live"),
  refundRazorpayPayment: vi.fn(async () => ({ id: "rfnd_1" })),
}));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

import { db } from "@/lib/db";
import { refundRazorpayPayment } from "@/lib/razorpay";
import { completePaidOrder } from "@/lib/fulfil";
import { refundOrderAsOwner } from "@/app/dashboard/(shell)/orders/actions";
import { refundPaidOrder } from "@/app/admin/actions";
import { resetDb, makeCreator, makeOffer, makePendingOrder } from "../helpers/factory.js";

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  state.academy = true;
});
afterAll(() => db.$disconnect());

async function paidOrder(creator, { priceInr = 99_900, paymentId = `pay_${Math.random()}` } = {}) {
  const { offer } = await makeOffer(creator, { priceInr });
  const order = await makePendingOrder(offer);
  await completePaidOrder({ orderId: order.id, paymentId });
  return db.order.findUnique({ where: { id: order.id } });
}

async function owner() {
  const who = await makeCreator();
  state.who = { user: who.user, creator: who.creator, member: null };
  return who;
}

describe("refunds by the school's owner", () => {
  it("refunds the owner's own paid order through their Razorpay and takes the access back", async () => {
    const { creator } = await owner();
    const order = await paidOrder(creator);

    expect(await refundOrderAsOwner(order.id)).toEqual({ ok: true });

    expect(refundRazorpayPayment).toHaveBeenCalledTimes(1);
    expect(refundRazorpayPayment.mock.calls[0][0]).toBe(order.razorpayPaymentId);
    expect(refundRazorpayPayment.mock.calls[0][1].notes.reason).toBe("Refund by school owner");
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("REFUNDED");
    expect(await db.enrollment.count({ where: { orderId: order.id } })).toBe(0);
  });

  it("will not touch another school's order", async () => {
    const other = await makeCreator();
    const order = await paidOrder(other.creator);
    await owner();

    expect(await refundOrderAsOwner(order.id)).toEqual({ error: "Order not found." });
    expect(refundRazorpayPayment).not.toHaveBeenCalled();
  });

  it("refuses a free order and an order already refunded", async () => {
    const { creator } = await owner();
    const free = await paidOrder(creator, { priceInr: 0 });
    const done = await paidOrder(creator);
    await db.order.update({ where: { id: done.id }, data: { status: "REFUNDED" } });

    expect(await refundOrderAsOwner(free.id)).toEqual({ error: "Only a paid order can be refunded." });
    expect(await refundOrderAsOwner(done.id)).toEqual({ error: "Only a paid order can be refunded." });
    expect(refundRazorpayPayment).not.toHaveBeenCalled();
  });

  it("a team member cannot refund", async () => {
    const { creator, user } = await makeCreator();
    const order = await paidOrder(creator);
    state.who = { user, creator, member: { id: "m1", modules: ["*"] } };

    await expect(refundOrderAsOwner(order.id)).rejects.toThrow("NEXT_REDIRECT /dashboard/no-access");
    expect(refundRazorpayPayment).not.toHaveBeenCalled();
  });

  it("on the marketplace creators cannot refund: the platform does", async () => {
    state.academy = false;
    const { creator } = await owner();
    const order = await paidOrder(creator);

    expect(await refundOrderAsOwner(order.id)).toEqual({ error: "Refunds are handled by the platform." });
    expect(refundRazorpayPayment).not.toHaveBeenCalled();
  });

  it("the platform admin's refund still works", async () => {
    state.academy = false;
    const { creator } = await owner();
    const order = await paidOrder(creator);

    expect(await refundPaidOrder(order.id)).toEqual({ ok: true });
    expect(refundRazorpayPayment.mock.calls[0][1].notes.reason).toBe("Refund by platform admin");
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("REFUNDED");
  });
});
