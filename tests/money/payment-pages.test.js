import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { completePaidOrder, grantOffer } from "@/lib/fulfil";
import { sendAccessEmail } from "@/lib/purchase-email";
import { accessEmail } from "@/lib/email-templates";
import { offerSchema, publishBlockers, redirectTarget } from "@/lib/offers";
import { resetDb, makeCreator, makeOffer, makePendingOrder, makeUser } from "../helpers/factory.js";

// Outside services are replaced: no real emails, no real Supabase accounts.
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
});
afterAll(() => db.$disconnect());

const base = { title: "Call", description: "<p>A call</p>", type: "ONE_TIME", priceInr: 99_900, compareAtPriceInr: null, slug: "call", successMessage: "", courseIds: [] };

describe("the link buyers are sent to after paying", () => {
  it("accepts an empty link, adds https:// when missing, and refuses anything that isn't a web address", () => {
    expect(offerSchema().parse({ ...base, redirectUrl: "" }).redirectUrl).toBeNull();
    expect(offerSchema().parse({ ...base, redirectUrl: " example.com/thanks " }).redirectUrl).toBe("https://example.com/thanks");
    expect(offerSchema().safeParse({ ...base, redirectUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(offerSchema().safeParse({ ...base, redirectUrl: "ftp://example.com" }).success).toBe(false);
    expect(offerSchema().safeParse({ ...base, redirectUrl: `https://example.com/${"a".repeat(500)}` }).success).toBe(false);
  });

  it("adds what happened to the link, keeping what was already in it, like Razorpay", () => {
    const url = new URL(redirectTarget({ redirectUrl: "https://example.com/thanks?src=ig", order: { id: "ord_1", razorpayPaymentId: "pay_9" }, status: "paid" }));
    expect(Object.fromEntries(url.searchParams)).toEqual({ src: "ig", status: "paid", order_id: "ord_1", payment_id: "pay_9" });
    const free = new URL(redirectTarget({ redirectUrl: "https://example.com/t", order: { id: "ord_2", razorpayPaymentId: null }, status: "registered" }));
    expect(Object.fromEntries(free.searchParams)).toEqual({ status: "registered", order_id: "ord_2" });
    expect(redirectTarget({ redirectUrl: "https://example.com/t", status: "already_owned" })).toBe("https://example.com/t?status=already_owned");
  });
});

describe("offers with no courses (payment pages)", () => {
  it("can be published with no courses, but not with only unpublished ones", () => {
    const ready = { title: "Call", description: "<p>A call</p>", type: "ONE_TIME", priceInr: 99_900 };
    expect(publishBlockers({ ...ready, items: [] })).toEqual([]);
    expect(publishBlockers({ ...ready, items: [{ course: { status: "DRAFT" } }] })).toHaveLength(1);
    expect(publishBlockers({ ...ready, items: [{ course: { status: "PUBLISHED" } }] })).toEqual([]);
  });

  it("records a new order every time, with nothing to enrol in", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 0, courses: 0 });
    const full = await db.offer.findUnique({ where: { id: offer.id }, include: { items: { include: { course: true } }, creator: true } });
    const user = await makeUser();
    const buyer = { name: "Pat", email: user.email, phone: "+919876543210" };

    const first = await grantOffer({ offer: full, user, buyer });
    const second = await grantOffer({ offer: full, user, buyer });
    expect(first.already).toBe(false);
    expect(second.already).toBe(false);
    expect(await db.order.count({ where: { offerId: offer.id, status: "PAID" } })).toBe(2);
    expect(await db.enrollment.count({ where: { userId: user.id } })).toBe(0);
    expect(sendAccessEmail).toHaveBeenCalledWith(expect.objectContaining({ hasCourses: false }));
  });

  it("completes a paid order and pays the creator their share", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 99_900, courses: 0 });
    const order = await makePendingOrder(offer);
    const result = await completePaidOrder({ orderId: order.id, paymentId: "pay_call" });
    expect(result.claimed).toBe(true);
    expect(result.order).toMatchObject({ status: "PAID", creatorShareInr: 94_905 });
    expect(await db.ledgerEntry.count({ where: { creatorId: creator.id } })).toBe(1);
    expect(sendAccessEmail).toHaveBeenCalledWith(expect.objectContaining({ hasCourses: false }));
  });

  it("sends a receipt without a start-learning button", () => {
    const mail = accessEmail({ name: "Pat", offerTitle: "Call", creatorName: "Asha", amountLabel: "₹999", paid: true, when: "today", reference: "pay_1", loginUrl: null });
    expect(mail.html).not.toContain("start learning");
    expect(mail.text).toContain("Keep this email as your receipt.");
    const course = accessEmail({ name: "Pat", offerTitle: "Course", creatorName: "Asha", amountLabel: "₹999", paid: true, when: "today", reference: "pay_1", loginUrl: "https://x.test/login" });
    expect(course.html).toContain("Log in and start learning");
  });
});
