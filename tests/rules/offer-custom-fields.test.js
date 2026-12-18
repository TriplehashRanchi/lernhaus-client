import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { startCheckout } from "@/app/c/actions";
import { studentDetails } from "@/app/dashboard/students/actions";
import { checkAnswers, cleanUtmLink, customFieldsSchema, offerSchema } from "@/lib/offers";
import { parseScripts } from "@/lib/custom-script";
import { resetDb, makeCreator, makeOffer } from "../helpers/factory.js";

let signedIn;
vi.mock("@/lib/auth", () => ({ requireModule: vi.fn(async () => signedIn) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

beforeEach(resetDb);

const FIELDS = [
  { id: "city", title: "City", help: "", optional: false },
  { id: "company", title: "Company", help: "", optional: true },
  { id: "src", title: "Source", help: "", optional: false, hidden: true, value: "webinar" },
];
const buyer = { name: "Asha Rao", email: "asha@example.test", phone: "9876543210" };

describe("custom fields at checkout", () => {
  it("checks the answers against the offer's fields", () => {
    expect(checkAnswers(FIELDS, { city: "  Pune ", company: "" })).toEqual({ answers: [{ title: "City", value: "Pune" }, { title: "Source", value: "webinar" }] });
    expect(checkAnswers(FIELDS, { company: "X" }).fieldErrors).toEqual({ city: "This field is required" });
    expect(checkAnswers(FIELDS, { city: "x".repeat(301) }).fieldErrors.city).toMatch(/300/);
    expect(checkAnswers([], { city: "ignored" })).toEqual({ answers: [] });
  });

  it("takes a dropdown answer only from its options", () => {
    const level = [{ id: "lvl", title: "Level", help: "", optional: false, type: "dropdown", options: ["Beginner", "Advanced"] }];
    expect(checkAnswers(level, { lvl: "Advanced" })).toEqual({ answers: [{ title: "Level", value: "Advanced" }] });
    expect(checkAnswers(level, { lvl: "Expert" }).fieldErrors).toEqual({ lvl: "Pick one of the options" });
    expect(checkAnswers(level, {}).fieldErrors).toEqual({ lvl: "This field is required" });
    const field = { id: "a", title: "Level", help: "", optional: false };
    expect(customFieldsSchema.safeParse([{ ...field, type: "dropdown", options: ["Only one"] }]).success).toBe(false);
    expect(customFieldsSchema.safeParse([{ ...field, type: "dropdown", options: ["One", "Two"] }]).success).toBe(true);
    expect(customFieldsSchema.safeParse([{ ...field, hidden: true, value: "" }]).success).toBe(false);
  });

  it("keeps a buyer's answers on the order and shows them in the student drawer", async () => {
    const { creator, user } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await db.offer.update({ where: { id: offer.id }, data: { type: "FREE", priceInr: 0, customFields: FIELDS } });

    const missing = await startCheckout(offer.id, { ...buyer, answers: {} });
    expect(missing.fieldErrors).toEqual({ city: "This field is required" });
    expect(await db.order.count()).toBe(0);

    const res = await startCheckout(offer.id, { ...buyer, answers: { city: "Pune", company: "Acme", sneaky: "no" } });
    expect(res.ok).toBe(true);
    const order = await db.order.findFirst();
    expect(order.answers).toEqual([{ title: "City", value: "Pune" }, { title: "Company", value: "Acme" }, { title: "Source", value: "webinar" }]);

    signedIn = { creator, user };
    const student = await db.user.findUnique({ where: { email: buyer.email } });
    const d = await studentDetails(student.id);
    expect(d.offers[0].answers).toEqual([{ title: "City", value: "Pune" }, { title: "Company", value: "Acme" }, { title: "Source", value: "webinar" }]);
  });
});

describe("the tracking script", () => {
  it("runs the script tags the creator pasted and nothing else", () => {
    const pixel = `<script>!function(f){f.fbq=1}(window);fbq('init','1');</script><noscript><img src="https://x.test/p.gif"></noscript>
      <script async src="//www.googletagmanager.com/gtm.js?id=GTM-1"></script><script src="http://insecure.test/a.js"></script><script src="javascript:alert(1)"></script>`;
    expect(parseScripts(pixel)).toEqual([{ code: "!function(f){f.fbq=1}(window);fbq('init','1');" }, { src: "https://www.googletagmanager.com/gtm.js?id=GTM-1" }]);
    expect(parseScripts("alert(1)")).toEqual([]);
    expect(parseScripts(null)).toEqual([]);
  });
});

describe("the redirect wait", () => {
  it("sends buyers straight to the link at 0 seconds, and to the receipt first when there is a wait", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await db.offer.update({ where: { id: offer.id }, data: { type: "FREE", priceInr: 0, redirectUrl: "https://example.com/thanks" } });

    const now = await startCheckout(offer.id, { ...buyer, answers: {} });
    expect(now.redirect).toMatch(/^https:\/\/example\.com\/thanks\?/);

    await db.offer.update({ where: { id: offer.id }, data: { redirectDelaySec: 5 } });
    const later = await startCheckout(offer.id, { ...buyer, email: "other@example.test", answers: {} });
    expect(later.redirect).toMatch(new RegExp(`^/c/${creator.slug}/${offer.slug}/success`));
  });
});

describe("the receipt button", () => {
  const base = { title: "T", description: "<p>x</p>", type: "FREE", priceInr: 0, compareAtPriceInr: null, slug: "t-offer", successMessage: "", courseIds: [], redirectUrl: "" };
  it("needs both a text and a link, unless the button is hidden", () => {
    const ok = offerSchema().safeParse({ ...base, buttonText: "Join WhatsApp Group", buttonUrl: "chat.whatsapp.com/abc" });
    expect(ok.success).toBe(true);
    expect(ok.data.buttonUrl).toBe("https://chat.whatsapp.com/abc");
    expect(offerSchema().safeParse({ ...base, buttonText: "Join", buttonUrl: "" }).success).toBe(false);
    expect(offerSchema().safeParse({ ...base, buttonText: "", buttonUrl: "https://x.test" }).success).toBe(false);
    expect(offerSchema().safeParse({ ...base, buttonText: "x".repeat(21), buttonUrl: "https://x.test" }).success).toBe(false);
    expect(offerSchema().safeParse({ ...base, buttonUrl: "javascript:alert(1)", buttonText: "Go" }).success).toBe(false);
    expect(offerSchema().safeParse({ ...base, buttonText: "", buttonUrl: "", buttonHidden: true }).success).toBe(true);
    expect(offerSchema().safeParse(base).success).toBe(true);
  });
});

describe("the UTM link", () => {
  it("keeps a link only when it has UTM tags", () => {
    const link = "https://acad.test/c/s/offer?utm_source=instagram&utm_medium=reel&utm_campaign=diwali";
    expect(cleanUtmLink(link)).toBe(link);
    expect(cleanUtmLink("https://acad.test/c/s/offer?ref=abc")).toBeNull();
    expect(cleanUtmLink("javascript:alert(1)?utm_source=x")).toBeNull();
    expect(cleanUtmLink("not a link")).toBeNull();
    expect(cleanUtmLink(`https://a.test/?utm_source=${"x".repeat(1000)}`)).toBeNull();
  });

  it("is saved on the order and shown in the student drawer", async () => {
    const { creator, user } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await db.offer.update({ where: { id: offer.id }, data: { type: "FREE", priceInr: 0 } });
    const link = "https://acad.test/c/s/offer?utm_source=instagram&utm_campaign=diwali";
    await startCheckout(offer.id, { ...buyer, answers: {}, utm: link });
    expect((await db.order.findFirst()).utmLink).toBe(link);
    signedIn = { creator, user };
    const student = await db.user.findUnique({ where: { email: buyer.email } });
    expect((await studentDetails(student.id)).offers[0].utm).toBe(link);
  });
});
