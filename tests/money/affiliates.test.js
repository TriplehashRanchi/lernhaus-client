import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { completePaidOrder, refundOrder } from "@/lib/fulfil";
import { affiliateForCheckout } from "@/lib/affiliate-sales";
import { cleanCode, commissionFor } from "@/lib/affiliate-meta";
import { affiliatePage, balances, dayBound, inviteAffiliate, markPaid, payoutsReport, recordClick, salesCsv, salesReport, savePaymentDetails, setAffiliateStatus, setOfferCommission } from "@/lib/affiliates";
import { resetDb, makeCreator, makeOffer, makePendingOrder, makeUser, days } from "../helpers/factory.js";

// Outside services are replaced: no real emails, no real Supabase accounts.
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
});
afterAll(() => db.$disconnect());

const send = vi.fn(async () => ({ ok: true }));
const later = (n) => new Date(Date.now() + days(n));

// A creator with a ₹1,000 offer at 20%, and Asha invited as an affiliate.
async function setup({ percent = 20 } = {}) {
  const { user: creatorUser, creator } = await makeCreator();
  const { offer } = await makeOffer(creator, { priceInr: 100_000 });
  await setOfferCommission(creator.id, offer.id, percent);
  const asha = await makeUser("asha@example.test");
  expect(await inviteAffiliate(creator, { name: "Asha Kumari", email: "asha@example.test" }, { send })).toMatchObject({ ok: true });
  const affiliate = await db.affiliate.findFirst({ where: { userId: asha.id } });
  const current = () => db.offer.findUnique({ where: { id: offer.id } });
  // A checkout through Asha's link, then payment.
  const order = async (email = `buyer${Math.random().toString(36).slice(2, 7)}@example.test`, code = affiliate.code) => {
    const pending = await makePendingOrder(offer, { email });
    const affiliateId = await affiliateForCheckout({ offer: await current(), code, buyerEmail: email });
    return db.order.update({ where: { id: pending.id }, data: { affiliateId } });
  };
  const buy = async (email, paymentId = `pay_${Math.random().toString(36).slice(2, 9)}`) => {
    const o = await order(email);
    await completePaidOrder({ orderId: o.id, paymentId });
    return { order: o, paymentId };
  };
  const page = async (now) => (await affiliatePage(asha.id, now))[0];
  return { creator, creatorUser, offer, asha, affiliate, order, buy, page };
}

describe("inviting", () => {
  it("creates the affiliate with a code and emails a login link", async () => {
    const t = await setup();
    expect(cleanCode(t.affiliate.code)).toBe(t.affiliate.code);
    expect(send.mock.calls[0][0].to).toBe("asha@example.test");
    expect(send.mock.calls[0][0].html).toContain("next=%2Flearn%2Faffiliate");
  });

  it("refuses a creator's email, a repeat, and bad details", async () => {
    const t = await setup();
    expect((await inviteAffiliate(t.creator, { name: "Me", email: t.creatorUser.email }, { send })).error).toContain("creator or admin");
    expect((await inviteAffiliate(t.creator, { name: "Asha", email: "ASHA@example.test" }, { send })).error).toContain("already your affiliate");
    expect(Object.keys((await inviteAffiliate(t.creator, { name: "", email: "x" }, { send })).fieldErrors)).toEqual(["name", "email"]);
    expect(await db.affiliate.count()).toBe(1);
  });

  it("makes an account for someone new", async () => {
    const t = await setup();
    const res = await inviteAffiliate(t.creator, { name: "Ravi Shankar", email: "ravi@example.test" }, { send });
    expect(res).toMatchObject({ ok: true, emailed: true });
    expect(await db.user.findUnique({ where: { email: "ravi@example.test" } })).not.toBeNull();
  });
});

describe("a sale through a link", () => {
  it("earns the rate on what was paid, and leaves the creator's platform split unchanged", async () => {
    const t = await setup();
    const { order } = await t.buy();
    const sale = await db.affiliateSale.findUnique({ where: { orderId: order.id } });
    expect(sale).toMatchObject({ amountInr: 100_000, percent: 20, commissionInr: 20_000 });
    const paid = await db.order.findUnique({ where: { id: order.id } });
    expect(paid).toMatchObject({ commissionInr: 5_000, creatorShareInr: 95_000 });
  });

  it("is recorded once, however many times the payment is confirmed", async () => {
    const t = await setup();
    const o = await t.order();
    await Promise.all([1, 2, 3].map(() => completePaidOrder({ orderId: o.id, paymentId: "pay_x" })));
    expect(await db.affiliateSale.count()).toBe(1);
  });

  it("earns nothing for one's own purchase, a wrong code, a paused affiliate or an offer that is off", async () => {
    const t = await setup();
    const offer = await db.offer.findUnique({ where: { id: t.offer.id } });
    const base = { offer, code: t.affiliate.code, buyerEmail: "x@example.test" };
    expect(await affiliateForCheckout(base)).toBe(t.affiliate.id);
    expect(await affiliateForCheckout({ ...base, buyerEmail: "ASHA@example.test" })).toBeNull();
    expect(await affiliateForCheckout({ ...base, viewerId: t.asha.id })).toBeNull();
    expect(await affiliateForCheckout({ ...base, code: "NOPE1234" })).toBeNull();
    expect(await affiliateForCheckout({ ...base, offer: { ...offer, affiliatePercent: null } })).toBeNull();
    await setAffiliateStatus(t.creator.id, t.affiliate.id, "PAUSED");
    expect(await affiliateForCheckout(base)).toBeNull();
  });

  it("earns nothing when the affiliate is paused or the offer switched off before payment", async () => {
    const t = await setup();
    const first = await t.order();
    await setAffiliateStatus(t.creator.id, t.affiliate.id, "PAUSED");
    await completePaidOrder({ orderId: first.id, paymentId: "pay_1" });
    await setAffiliateStatus(t.creator.id, t.affiliate.id, "ACTIVE");
    const second = await t.order();
    await setOfferCommission(t.creator.id, t.offer.id, null);
    await completePaidOrder({ orderId: second.id, paymentId: "pay_2" });
    expect(await db.affiliateSale.count()).toBe(0);
  });

  it("keeps its rate when the creator changes it later", async () => {
    const t = await setup();
    await t.buy();
    await setOfferCommission(t.creator.id, t.offer.id, 50);
    await t.buy();
    expect((await db.affiliateSale.findMany({ orderBy: { createdAt: "asc" } })).map((s) => s.commissionInr)).toEqual([20_000, 50_000]);
  });

  it("uses the amount after a coupon, rounded down", () => {
    expect(commissionFor(80_000, 20)).toBe(16_000);
    expect(commissionFor(99_999, 15)).toBe(14_999);
  });
});

describe("refunds and payments", () => {
  it("holds a commission for 7 days, then it is ready to pay", async () => {
    const t = await setup();
    await t.buy();
    expect(await t.page()).toMatchObject({ earned: 20_000, onHold: 20_000, ready: 0 });
    expect(await t.page(later(8))).toMatchObject({ onHold: 0, ready: 20_000, paid: 0 });
  });

  it("cancels the commission on a refund", async () => {
    const t = await setup();
    const { paymentId } = await t.buy();
    await refundOrder({ paymentId });
    const page = await t.page(later(8));
    expect(page).toMatchObject({ earned: 0, ready: 0, saleCount: 0 });
    expect(page.sales[0].status).toBe("Cancelled");
    expect((await salesReport({ creatorId: t.creator.id })).totals).toEqual({ sales: 0, amountInr: 0, commissionInr: 0 });
  });

  it("records a payment once, for the amount on screen only", async () => {
    const t = await setup();
    await t.buy();
    const now = later(8);
    expect(await markPaid(t.creator.id, t.affiliate.id, { expectedInr: 1, note: "" }, now)).toHaveProperty("error");
    const both = await Promise.all([1, 2].map(() => markPaid(t.creator.id, t.affiliate.id, { expectedInr: 20_000, note: "UPI 123" }, now)));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.affiliatePayment.count()).toBe(1);
    const page = await t.page(now);
    expect(page).toMatchObject({ ready: 0, paid: 20_000 });
    expect(page.sales[0].status).toBe("Paid");
  });

  it("cannot pay before the hold ends, or another creator's affiliate", async () => {
    const t = await setup();
    await t.buy();
    expect(await markPaid(t.creator.id, t.affiliate.id, { expectedInr: 20_000 })).toHaveProperty("error");
    const { creator: other } = await makeCreator();
    expect(await markPaid(other.id, t.affiliate.id, { expectedInr: 20_000 }, later(8))).toHaveProperty("error");
    expect(await setAffiliateStatus(other.id, t.affiliate.id, "PAUSED")).toHaveProperty("error");
    expect(await setOfferCommission(other.id, t.offer.id, 90)).toHaveProperty("error");
    expect((await payoutsReport(other.id))).toEqual([]);
  });

  it("takes back money already paid for a refunded sale from the next one", async () => {
    const t = await setup();
    const first = await t.buy();
    await markPaid(t.creator.id, t.affiliate.id, { expectedInr: 20_000 }, later(8));
    await refundOrder({ paymentId: first.paymentId });
    expect(await t.page(later(8))).toMatchObject({ ready: 0, recover: 20_000 });
    await t.buy();
    await t.buy();
    expect(await t.page(later(8))).toMatchObject({ ready: 20_000, recover: 0 });
  });

  it("adds up balances the same way for any mix", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const at = (d) => new Date(now.getTime() - days(d));
    const sales = [
      { createdAt: at(30), commissionInr: 100, cancelledAt: null },
      { createdAt: at(2), commissionInr: 50, cancelledAt: null },
      { createdAt: at(30), commissionInr: 999, cancelledAt: at(1) },
    ];
    expect(balances(sales, [{ amountInr: 40 }], now)).toEqual({ earned: 150, onHold: 50, ready: 60, paid: 40, recover: 0 });
  });
});

describe("clicks", () => {
  it("count once per visitor per offer per day, never the affiliate's own", async () => {
    const t = await setup();
    const click = (extra) => recordClick({ offerId: t.offer.id, code: t.affiliate.code, visitorKey: "visitor-0001", ...extra });
    expect(await click()).toBe(true);
    expect(await click()).toBe(false);
    expect(await click({ visitorKey: "visitor-0002" })).toBe(true);
    expect(await click({ now: later(1) })).toBe(true);
    expect(await click({ visitorKey: "visitor-0003", viewerId: t.asha.id })).toBe(false);
    expect(await click({ visitorKey: "bad key!" })).toBe(false);
    expect(await click({ code: "NOPE1234", visitorKey: "visitor-0004" })).toBe(false);
    expect((await salesReport({ creatorId: t.creator.id })).rows[0].clicks).toBe(3);
  });
});

describe("reports and privacy", () => {
  it("show the affiliate a buyer's first name and initial only", async () => {
    const t = await setup();
    const o = await t.order("secret.buyer@example.test");
    await db.order.update({ where: { id: o.id }, data: { buyerName: "Kunal Kumar", buyerPhone: "9876501234" } });
    await completePaidOrder({ orderId: o.id, paymentId: "pay_1" });
    const page = await t.page();
    expect(page.sales[0].buyer).toBe("Kunal K.");
    const shown = JSON.stringify(page);
    expect(shown).not.toContain("secret.buyer");
    expect(shown).not.toContain("9876501234");
  });

  it("filter sales by Indian calendar dates and export safely", async () => {
    const t = await setup();
    await t.buy();
    await db.affiliateSale.updateMany({ data: { createdAt: new Date("2026-12-02T20:00:00Z") } }); // 3 Dec in India
    const on = async (from, to) => (await salesReport({ creatorId: t.creator.id, from: dayBound(from), to: dayBound(to, true) })).totals.sales;
    expect(await on("2026-12-03", "2026-12-03")).toBe(1);
    expect(await on("2026-12-02", "2026-12-02")).toBe(0);
    expect(dayBound("nonsense")).toBeNull();
    expect(salesCsv([{ name: "=1+1", email: "a@b.com", phone: "+91", clicks: 0, sales: [], amountInr: 100, commissionInr: 20 }])).toContain(`"'=1+1"`);
  });

  it("store the UPI ID encrypted, and only the affiliate can set it", async () => {
    const t = await setup();
    expect((await savePaymentDetails(t.asha.id, t.affiliate.id, { upiId: "not-a-upi" })).fieldErrors).toHaveProperty("upiId");
    const stranger = await makeUser();
    expect(await savePaymentDetails(stranger.id, t.affiliate.id, { upiId: "me@bank" })).toHaveProperty("error");
    await savePaymentDetails(t.asha.id, t.affiliate.id, { upiId: "asha@okbank" });
    expect((await db.affiliate.findUnique({ where: { id: t.affiliate.id } })).upiId).not.toContain("asha");
    expect((await payoutsReport(t.creator.id))[0]).toMatchObject({ upiId: "asha@okbank", bank: null });
  });

  const bank = { accountName: "Asha Kumari", accountNumber: "123456789012", accountNumberConfirm: "123456789012", ifsc: "hdfc0001234" };

  it("store the account number encrypted and send it in full only when money is ready", async () => {
    const t = await setup();
    expect(await savePaymentDetails(t.asha.id, t.affiliate.id, bank)).toEqual({ ok: true });
    const stored = await db.affiliate.findUnique({ where: { id: t.affiliate.id } });
    expect(stored).toMatchObject({ accountName: "Asha Kumari", accountLast4: "9012", ifsc: "HDFC0001234", upiId: null });
    expect(stored.accountEnc).not.toContain("123456789012");
    expect((await t.page()).bank).toEqual({ name: "Asha Kumari", ifsc: "HDFC0001234", last4: "9012" });
    expect((await payoutsReport(t.creator.id))[0].bank.number).toBe("");
    await t.buy();
    expect((await payoutsReport(t.creator.id, later(8)))[0].bank.number).toBe("123456789012");
  });

  it("keep the saved account number when it is left blank, and remove the account when asked", async () => {
    const t = await setup();
    await savePaymentDetails(t.asha.id, t.affiliate.id, bank);
    await savePaymentDetails(t.asha.id, t.affiliate.id, { upiId: "asha@okbank", accountName: "Asha K", ifsc: "ICIC0000001" });
    expect((await t.page()).bank).toEqual({ name: "Asha K", ifsc: "ICIC0000001", last4: "9012" });
    await savePaymentDetails(t.asha.id, t.affiliate.id, { upiId: "asha@okbank", removeBank: true });
    expect(await t.page()).toMatchObject({ upiId: "asha@okbank", bank: null });
    expect(await db.affiliate.findUnique({ where: { id: t.affiliate.id } })).toMatchObject({ accountEnc: null, accountName: null, ifsc: null });
  });

  it("refuse a half-filled or mistyped bank account and change nothing", async () => {
    const t = await setup();
    const errors = async (input) => Object.keys((await savePaymentDetails(t.asha.id, t.affiliate.id, input)).fieldErrors ?? {});
    expect(await errors({ accountName: "Asha Kumari" })).toEqual(["ifsc", "accountNumber"]);
    expect(await errors({ ...bank, accountNumberConfirm: "123456789013" })).toEqual(["accountNumberConfirm"]);
    expect(await errors({ ...bank, accountNumber: "12ab", accountNumberConfirm: "12ab" })).toEqual(["accountNumber"]);
    expect(await errors({ ...bank, ifsc: "HDFC123", upiId: "asha@okbank" })).toEqual(["ifsc"]);
    expect(await db.affiliate.findUnique({ where: { id: t.affiliate.id } })).toMatchObject({ upiId: null, accountEnc: null });
  });
});

describe("the list of sales on the creator tabs", () => {
  it("gives each sale its state, also when a date range hides the others", async () => {
    const t = await setup();
    const old = await t.buy("old@example.test");
    await db.affiliateSale.update({ where: { orderId: old.order.id }, data: { createdAt: later(-10) } });
    const fresh = await t.buy("fresh@example.test");
    const states = async (range = {}) => (await salesReport({ creatorId: t.creator.id, ...range })).rows[0].sales.map((s) => s.status);
    const payoutStates = async () => (await payoutsReport(t.creator.id))[0].sales.map((s) => s.status);

    expect(await states()).toEqual(["On hold", "Ready"]); // newest first
    await markPaid(t.creator.id, t.affiliate.id, { expectedInr: 20_000, note: "" });
    expect(await states()).toEqual(["On hold", "Paid"]);
    expect(await states({ from: later(-1) })).toEqual(["On hold"]);
    expect(await states({ to: later(-9) })).toEqual(["Paid"]);
    expect((await payoutsReport(t.creator.id))[0].sales[0]).toMatchObject({ email: "fresh@example.test", amountInr: 100_000, commissionInr: 20_000 });

    // A refund leaves the sales tab, and stays on Payouts marked as cancelled.
    await refundOrder({ paymentId: fresh.paymentId });
    expect(await states()).toEqual(["Paid"]);
    expect(await payoutStates()).toEqual(["Cancelled", "Paid"]);
  });
});
