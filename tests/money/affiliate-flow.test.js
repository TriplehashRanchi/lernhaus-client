import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { proxy } from "@/proxy";
import { countAffiliateClick, startCheckout } from "@/app/c/actions";
import { verifyCode } from "@/app/login/actions";
import { completePaidOrder } from "@/lib/fulfil";
import { isAffiliateOnly, requireStudent } from "@/lib/auth";
import { inviteAffiliate, setOfferCommission } from "@/lib/affiliates";
import { VISITOR_COOKIE, refCookie } from "@/lib/affiliate-meta";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

// The whole path with the real code: link -> cookie -> click -> checkout -> payment, and the affiliate's
// login. Only the outside services (browser cookies, Supabase, Razorpay, email) are stand-ins.
const browser = new Map(); // the visitor's cookies
let signedIn = null; // the account signed in in this browser, if any

// There is no real request in a test, so waiting for one does nothing.
vi.mock("next/server", async (original) => ({ ...(await original()), connection: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name) => (browser.has(name) ? { name, value: browser.get(name) } : undefined) }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: signedIn ? { id: signedIn.id, email: signedIn.email } : null } }),
      verifyOtp: async () => ({ data: { user: signedIn ? { id: signedIn.id, email: signedIn.email, user_metadata: {} } : null }, error: null }),
    },
  }),
}));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));
vi.mock("@/lib/razorpay", () => ({
  paymentsConfigured: () => true,
  publicKeyId: () => "rzp_test_key",
  createRazorpayOrder: async () => ({ id: `order_${Math.random().toString(36).slice(2, 10)}` }),
  verifyPaymentSignature: () => true,
  orderMode: (o) => (o.testMode ? "test" : "live"),
  fetchOrderPayments: async () => [],
}));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(async () => {
  await resetDb();
  browser.clear();
  signedIn = null;
});
afterAll(() => db.$disconnect());

async function setup() {
  const { creator } = await makeCreator();
  const { offer } = await makeOffer(creator, { priceInr: 100_000 });
  await setOfferCommission(creator.id, offer.id, 20);
  const asha = await makeUser("asha@example.test");
  await inviteAffiliate(creator, { name: "Asha Kumari", email: "asha@example.test" }, { send: async () => ({ ok: true }) });
  const affiliate = await db.affiliate.findFirst({ where: { userId: asha.id } });
  return { creator, offer, asha, affiliate };
}

// Opens an address the way a browser would: through the proxy, keeping the cookies it sets.
async function visit(path) {
  const request = new NextRequest(`http://localhost:3000${path}`);
  for (const [name, value] of browser) request.cookies.set(name, value);
  const response = await proxy(request);
  for (const cookie of response.cookies.getAll()) browser.set(cookie.name, cookie.value);
  return response;
}

const buyer = { name: "Kunal Kumar", email: "kunal@example.test", phone: "9876543210" };

describe("an affiliate sale from link to commission", () => {
  it("sets the cookie, counts the click, notes the order and pays the commission", async () => {
    const t = await setup();
    const response = await visit(`/c/${t.creator.slug}/${t.offer.slug}?ref=${t.affiliate.code.toLowerCase()}`);

    const cookie = response.cookies.get(refCookie(t.creator.slug));
    expect(cookie).toMatchObject({ value: t.affiliate.code, httpOnly: true, sameSite: "lax", maxAge: 30 * 24 * 60 * 60 });
    expect(browser.get(VISITOR_COOKIE)).toMatch(/^[0-9a-f-]{36}$/);

    await countAffiliateClick(t.offer.id, t.affiliate.code);
    await countAffiliateClick(t.offer.id, t.affiliate.code);
    expect(await db.affiliateClick.count()).toBe(1);

    // The buyer comes back later without the ?ref= part, and buys.
    await visit(`/c/${t.creator.slug}/${t.offer.slug}`);
    expect((await startCheckout(t.offer.id, buyer)).ok).toBe(true);
    const order = await db.order.findFirst({ where: { buyerEmail: buyer.email } });
    expect(order.affiliateId).toBe(t.affiliate.id);
    expect(await db.affiliateSale.count()).toBe(0); // nothing until it is paid

    await completePaidOrder({ orderId: order.id, paymentId: "pay_1" });
    expect(await db.affiliateSale.findFirst()).toMatchObject({ affiliateId: t.affiliate.id, commissionInr: 20_000 });
  });

  it("gives the sale to the last link clicked", async () => {
    const t = await setup();
    await inviteAffiliate(t.creator, { name: "Ravi", email: "ravi@example.test" }, { send: async () => ({ ok: true }) });
    const ravi = await db.affiliate.findFirst({ where: { user: { email: "ravi@example.test" } } });
    await visit(`/c/${t.creator.slug}/${t.offer.slug}?ref=${t.affiliate.code}`);
    await visit(`/c/${t.creator.slug}/${t.offer.slug}?ref=${ravi.code}`);
    await startCheckout(t.offer.id, buyer);
    expect((await db.order.findFirst({ where: { buyerEmail: buyer.email } })).affiliateId).toBe(ravi.id);
  });

  it("notes no affiliate without a link, or when the affiliate is signed in and buying for someone", async () => {
    const t = await setup();
    await startCheckout(t.offer.id, buyer);
    await visit(`/c/${t.creator.slug}/${t.offer.slug}?ref=${t.affiliate.code}`);
    signedIn = t.asha;
    await startCheckout(t.offer.id, { ...buyer, email: "friend@example.test" });
    expect(await db.order.count({ where: { affiliateId: { not: null } } })).toBe(0);
    await countAffiliateClick(t.offer.id, t.affiliate.code);
    expect(await db.affiliateClick.count()).toBe(0);
  });

  it("sets no cookie for a malformed code or another kind of page", async () => {
    await visit("/c/someone/offer?ref=%3Cscript%3E");
    await visit("/privacy?ref=ABCD1234");
    expect([...browser.keys()]).toEqual([]);
  });
});

describe("where an affiliate lands after logging in", () => {
  const login = async (user) => {
    signedIn = user;
    return verifyCode({ email: user.email, code: "123456" });
  };

  it("is the affiliate page when they have no course", async () => {
    const t = await setup();
    expect(await login(t.asha)).toEqual({ ok: true, next: "/learn/affiliate" });
  });

  it("is My courses when they are also a student", async () => {
    const t = await setup();
    const course = await db.course.findFirst({ where: { creatorId: t.creator.id } });
    await db.enrollment.create({ data: { userId: t.asha.id, courseId: course.id } });
    expect(await login(t.asha)).toEqual({ ok: true, next: "/learn" });
  });
});

describe("the student pages", () => {
  const enrol = async (t, user) => {
    const course = await db.course.findFirst({ where: { creatorId: t.creator.id } });
    await db.enrollment.create({ data: { userId: user.id, courseId: course.id } });
  };

  it("send an affiliate with no course to the affiliate page", async () => {
    const t = await setup();
    signedIn = t.asha;
    expect(await isAffiliateOnly(t.asha.id)).toBe(true);
    await expect(requireStudent("/learn/community")).rejects.toMatchObject({ digest: expect.stringContaining("/learn/affiliate") });
  });

  it("open for an affiliate who has a course", async () => {
    const t = await setup();
    await enrol(t, t.asha);
    signedIn = t.asha;
    expect(await isAffiliateOnly(t.asha.id)).toBe(false);
    expect(await requireStudent()).toMatchObject({ id: t.asha.id });
  });

  it("open for someone who is not an affiliate, with or without a course", async () => {
    const t = await setup();
    const kunal = await makeUser(buyer.email);
    signedIn = kunal;
    expect(await requireStudent()).toMatchObject({ id: kunal.id });
    await enrol(t, kunal);
    expect(await isAffiliateOnly(kunal.id)).toBe(false);
    expect(await requireStudent()).toMatchObject({ id: kunal.id });
  });
});
