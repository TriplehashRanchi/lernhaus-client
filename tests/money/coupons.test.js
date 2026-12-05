import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { applyCoupon, couponProblem, priceWithCoupon } from "@/lib/coupons";
import { completePaidOrder } from "@/lib/fulfil";
import { createCoupon, deleteCoupon } from "@/app/dashboard/coupons/actions";
import { requireCreator } from "@/lib/auth";
import { resetDb, makeCreator, makeOffer, makePendingOrder, days } from "../helpers/factory.js";

// The module and owner guards ask the same "who is signed in" as requireCreator, so they follow its mock.
vi.mock("@/lib/auth", () => {
  const requireCreator = vi.fn();
  return { requireCreator, requireModule: vi.fn((_key, path) => requireCreator(path)), requireOwner: vi.fn((path) => requireCreator(path)) };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("coupon price maths", () => {
  it("takes a percent or a flat amount off", () => {
    expect(priceWithCoupon(149_900, { type: "PERCENT", percentOff: 20 })).toEqual({ discountInr: 29_980, finalInr: 119_920 });
    expect(priceWithCoupon(149_900, { type: "FLAT", amountOffInr: 50_000 })).toEqual({ discountInr: 50_000, finalInr: 99_900 });
  });

  it("never goes below zero and makes 100% free", () => {
    expect(priceWithCoupon(49_900, { type: "FLAT", amountOffInr: 100_000 })).toEqual({ discountInr: 49_900, finalInr: 0 });
    expect(priceWithCoupon(49_900, { type: "PERCENT", percentOff: 100 })).toEqual({ discountInr: 49_900, finalInr: 0 });
  });

  it("keeps a paid price at least ₹1, because Razorpay cannot charge less", () => {
    expect(priceWithCoupon(10_000, { type: "FLAT", amountOffInr: 9_950 })).toEqual({ discountInr: 9_900, finalInr: 100 });
  });
});

describe("when a coupon can be used", () => {
  const offer = { id: "o1", creatorId: "c1", type: "ONE_TIME", priceInr: 10_000 };
  const base = { creatorId: "c1", active: true, expiresAt: null, maxUses: null, usedCount: 0, allOffers: true, offers: [] };

  it("refuses paused, expired, used-up, other creators' and other offers' coupons", () => {
    expect(couponProblem(base, offer)).toBeNull();
    expect(couponProblem({ ...base, active: false }, offer)).toMatch(/no longer active/);
    expect(couponProblem({ ...base, startsAt: new Date(Date.now() + 60_000) }, offer)).toMatch(/not active yet/);
    expect(couponProblem({ ...base, startsAt: new Date(Date.now() - 60_000) }, offer)).toBeNull();
    expect(couponProblem({ ...base, expiresAt: new Date(Date.now() - 1000) }, offer)).toMatch(/expired/);
    expect(couponProblem({ ...base, maxUses: 5, usedCount: 5 }, offer)).toMatch(/fully used/);
    expect(couponProblem({ ...base, creatorId: "someone-else" }, offer)).toMatch(/not valid/);
    expect(couponProblem({ ...base, allOffers: false, offers: [{ offerId: "o2" }] }, offer)).toMatch(/does not apply/);
    expect(couponProblem({ ...base, allOffers: false, offers: [{ offerId: "o1" }] }, offer)).toBeNull();
    expect(couponProblem(null, offer)).toMatch(/not valid/);
  });
});

describe("coupons in the database", () => {
  async function setup(couponData = {}) {
    const who = await makeCreator();
    vi.mocked(requireCreator).mockResolvedValue(who);
    const { offer } = await makeOffer(who.creator, { priceInr: 149_900 });
    const coupon = await db.coupon.create({ data: { creatorId: who.creator.id, code: "LAUNCH20", type: "PERCENT", percentOff: 20, ...couponData } });
    return { ...who, offer, coupon };
  }

  it("finds a code whatever the letter case", async () => {
    const { offer } = await setup();
    const res = await applyCoupon(offer, " launch20 ");
    expect(res).toMatchObject({ discountInr: 29_980, finalInr: 119_920 });
    expect((await applyCoupon(offer, "NOPE")).error).toMatch(/not valid/);
  });

  it("counts a use once when the order is paid, and splits commission on the discounted price", async () => {
    const { offer, coupon } = await setup();
    const order = await makePendingOrder(offer, { amountInr: 119_920 });
    await db.order.update({ where: { id: order.id }, data: { couponId: coupon.id, couponCode: coupon.code, discountInr: 29_980 } });

    await Promise.all([completePaidOrder({ orderId: order.id, paymentId: "pay_1" }), completePaidOrder({ orderId: order.id, paymentId: "pay_1" })]);

    expect((await db.coupon.findUnique({ where: { id: coupon.id } })).usedCount).toBe(1);
    expect(await db.order.findUnique({ where: { id: order.id } })).toMatchObject({ commissionInr: 5_996, creatorShareInr: 113_924 });
  });

  it("stops working once the usage limit is reached", async () => {
    const { offer, coupon } = await setup({ maxUses: 1 });
    const order = await makePendingOrder(offer, { amountInr: 119_920 });
    await db.order.update({ where: { id: order.id }, data: { couponId: coupon.id } });
    await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });

    expect((await applyCoupon(offer, "LAUNCH20")).error).toMatch(/fully used/);
  });

  it("checks what the creator types when creating one", async () => {
    await setup();
    const bad = await createCoupon({ code: "a", type: "PERCENT", percent: "150", allOffers: false, offerIds: [], maxUses: "0", expiresAt: "2020-01-01T10:00" });
    expect(Object.keys(bad.fieldErrors).sort()).toEqual(["code", "expiresAt", "maxUses", "offers", "value"]);

    const backwards = await createCoupon({ code: "range1", type: "PERCENT", percent: "10", startsAt: "2099-02-01T10:00", expiresAt: "2099-01-01T10:00" });
    expect(backwards.fieldErrors.expiresAt).toMatch(/after the start/);

    const dup = await createCoupon({ code: "launch20", type: "PERCENT", percent: "10" });
    expect(dup.fieldErrors.code).toMatch(/already have/);

    const ok = await createCoupon({ code: "flat500", type: "FLAT", amount: "500", maxUses: "50", startsAt: "2099-01-01T10:00", expiresAt: "2099-01-31T22:00" });
    expect(ok.ok).toBe(true);
    const saved = await db.coupon.findFirst({ where: { code: "FLAT500" } });
    expect(saved).toMatchObject({ type: "FLAT", amountOffInr: 50_000, maxUses: 50 });
    // 10:00 in India is 04:30 UTC.
    expect(saved.startsAt.toISOString()).toBe("2099-01-01T04:30:00.000Z");
  });

  it("only lets an unused coupon be deleted", async () => {
    const { coupon } = await setup({ usedCount: 3, expiresAt: new Date(Date.now() + days(5)) });
    expect((await deleteCoupon(coupon.id)).error).toMatch(/Pause it instead/);
    await db.coupon.update({ where: { id: coupon.id }, data: { usedCount: 0 } });
    expect(await deleteCoupon(coupon.id)).toEqual({ ok: true });
  });
});
