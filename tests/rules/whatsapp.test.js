import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { engazo, EngazoError } from "@/lib/engazo";
import { refundOrder } from "@/lib/fulfil";
import { sendAccessEmail } from "@/lib/purchase-email";
import { chooseWhatsappTemplate, createWhatsappTemplate, getWhatsapp, getWhatsappProfile, handleEngazoEvent, saveWhatsappProfile, sendPurchaseWhatsapp, setWhatsappEnabled, startConnect, syncWhatsapp, whatsappOn } from "@/lib/whatsapp";
import { attachmentFolder, saveAttachment, saveProfilePicture } from "@/lib/whatsapp-attachment";
import { runWhatsappAutomations } from "@/lib/whatsapp-automations";
import { cleanProfile, cleanWhatsappTemplate, fillTemplate, templateName, variablesIn, WHATSAPP_EVENTS, WHATSAPP_KINDS } from "@/lib/whatsapp-meta";
import { queueWorkshopNotice } from "@/lib/workshop-notices";
import { POST } from "@/app/api/webhooks/engazo/route";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

// Engazo itself is faked: nothing in these tests leaves the machine.
vi.mock("@/lib/engazo", async () => ({ ...(await vi.importActual("@/lib/engazo")), engazo: vi.fn() }));
// The tests run as a customer who has the WhatsApp feature, whichever customer the build is for.
vi.mock("@/lib/site", async () => ({ ...(await vi.importActual("@/lib/site")), hasFeature: (key) => key === "whatsapp" }));
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(async () => ({ ok: true })), emailConfigured: () => true }));

const NUMBER = { id: "num_1", display_phone_number: "+91 90000 12345", verified_name: "Riya Teaches", status: "connected", payment_url: "https://meta.example/pay" };
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms);

// A small Engazo: one number, and templates that start PENDING.
let remote;
function fakeEngazo() {
  remote = { profile: { about: "Hello", websites: [], vertical: "EDU" }, workspace: false, numbers: [NUMBER], templates: [], sent: [], failWith: null };
  engazo.mockReset();
  engazo.mockImplementation(async (method, path, { body, key } = {}) => {
    if (method === "GET" && path.startsWith("/workspaces/")) {
      if (!remote.workspace) throw new EngazoError(404, { code: "not_found" });
      return { id: "ws_1" };
    }
    if (method === "POST" && path === "/workspaces") return (remote.workspace = true), { id: "ws_1" };
    if (method === "GET" && path === "/numbers") {
      if (!remote.workspace) throw new EngazoError(404, { code: "not_found" });
      return { data: remote.numbers };
    }
    if (method === "POST" && path === "/connect-links") return { url: "https://app.engazo.in/connect/abc" };
    if (method === "GET" && path.endsWith("/profile")) return remote.profile;
    if (method === "PATCH" && path.endsWith("/profile")) return (remote.profile = { ...remote.profile, ...body });
    if (method === "POST" && path === "/templates/sync") return { synced: remote.templates.length };
    if (method === "GET" && path.startsWith("/templates?")) return { data: remote.templates, has_more: false, next_cursor: null };
    if (method === "POST" && path === "/templates") {
      if (remote.templates.some((t) => t.name === body.name)) throw new EngazoError(409, { code: "conflict" });
      const t = { ...body, status: "PENDING", rejected_reason: null };
      remote.templates.push(t);
      return t;
    }
    if (method === "POST" && path === "/messages") {
      if (remote.failWith) throw remote.failWith;
      remote.sent.push({ ...body, key });
      return { id: `msg_${remote.sent.length}`, status: "queued" };
    }
    throw new Error(`unexpected call ${method} ${path}`);
  });
}

beforeEach(async () => {
  await resetDb();
  process.env.ENGAZO_API_KEY = "ep_test_fake";
  fakeEngazo();
});
afterAll(() => db.$disconnect());

const PURCHASE = { kind: "PURCHASE_CONFIRMATION", name: "order_confirmed", category: "UTILITY", body: "Hi {{name}}, you have joined *{{offer}}*. Start learning now.", buttonText: "", buttonUrl: "" };

// A school whose number is connected.
async function connected() {
  const { creator } = await makeCreator();
  remote.workspace = true;
  await syncWhatsapp(creator.id);
  return creator;
}

// Writes a template, has WhatsApp approve it, picks it for its event and switches the event on.
async function live(creator, input, since = ago(100 * DAY)) {
  expect(await createWhatsappTemplate(creator.id, input)).toEqual({ ok: true });
  remote.templates.find((t) => t.name === input.name).status = "APPROVED";
  await syncWhatsapp(creator.id);
  const template = await db.whatsappTemplate.findFirst({ where: { creatorId: creator.id, name: input.name } });
  expect(await chooseWhatsappTemplate(creator.id, input.kind, template.id)).toEqual({ ok: true });
  expect(await setWhatsappEnabled(creator.id, input.kind, true, since)).toEqual({ ok: true });
  return template;
}

// A school that sends the purchase confirmation.
async function ready() {
  const creator = await connected();
  const { offer, courses } = await makeOffer(creator);
  await live(creator, PURCHASE);
  const order = (extra = {}) =>
    db.order.create({ data: { offerId: offer.id, buyerName: "Asha Rao", buyerEmail: "asha@example.test", buyerPhone: "+919876543210", amountInr: 100, status: "PAID", ...extra } });
  return { creator, offer, courses, order };
}

const event = (creatorId, kind) => getWhatsapp(creatorId).then((w) => w.events.find((e) => e.kind === kind));

describe("whether WhatsApp is on", () => {
  it("needs the key as well as the customer's feature", () => {
    expect(whatsappOn()).toBe(true);
    delete process.env.ENGAZO_API_KEY;
    expect(whatsappOn()).toBe(false);
  });
});

describe("connecting a number", () => {
  it("makes the school's workspace, then gives the link to open when there is no number yet", async () => {
    const { creator } = await makeCreator();
    remote.numbers = [];
    expect(await startConnect(creator, "https://x.test/back")).toEqual({ url: "https://app.engazo.in/connect/abc" });
    expect(engazo).toHaveBeenCalledWith("POST", "/workspaces", { body: { name: creator.displayName, external_id: creator.id } });
    expect((await getWhatsapp(creator.id)).account).toBeNull();
  });

  it("needs no link when a number is already there, and the school starts with no templates", async () => {
    const { creator } = await makeCreator();
    expect(await startConnect(creator, "https://x.test/back")).toEqual({ connected: true });
    const { account, templates, events } = await getWhatsapp(creator.id);
    expect(account).toMatchObject({ phone: "+91 90000 12345", verifiedName: "Riya Teaches", status: "connected" });
    expect(templates).toEqual([]);
    expect(events.map((e) => e.kind)).toEqual(WHATSAPP_KINDS);
    expect(events.every((e) => !e.enabled && !e.templateId)).toBe(true);
    expect(remote.templates).toEqual([]);
  });
});

describe("writing a template", () => {
  it("checks the name, the variables of its event, WhatsApp's own rules and the button", () => {
    const errors = (extra) => cleanWhatsappTemplate({ ...PURCHASE, ...extra }).fieldErrors ?? {};
    expect(cleanWhatsappTemplate(PURCHASE).value).toMatchObject({ name: "order_confirmed", buttonText: null, buttonUrl: null });
    expect(errors({ name: "Order Confirmed" })).toHaveProperty("name");
    expect(errors({ kind: "NOPE" })).toHaveProperty("kind");
    expect(errors({ category: "AUTHENTICATION" })).toHaveProperty("category");
    expect(errors({ body: "" })).toHaveProperty("body");
    expect(errors({ body: "Hi {{name}}, see {{workshop}} soon." })).toHaveProperty("body"); // not a purchase variable
    expect(errors({ body: "Hi {{ name }}, welcome." })).toHaveProperty("body");
    expect(errors({ body: "{{name}}, welcome." })).toHaveProperty("body");
    expect(errors({ body: "Welcome {{name}}" })).toHaveProperty("body");
    expect(errors({ body: "Hi {{name}}{{offer}} there." })).toHaveProperty("body");
    expect(errors({ buttonText: "Open" })).toHaveProperty("buttonUrl");
    expect(errors({ buttonUrl: "https://x.test/learn" })).toHaveProperty("buttonText");
    expect(errors({ buttonText: "Open", buttonUrl: "http://x.test" })).toHaveProperty("buttonUrl");
    expect(errors({ buttonText: "Open", buttonUrl: "https://x.test/learn" })).toEqual({});
    expect(templateName(" Order Confirmed! ")).toBe("order_confirmed");
    // Every event's own variables can be used and have an example.
    for (const kind of WHATSAPP_KINDS) {
      const text = `Hello ${WHATSAPP_EVENTS[kind].variables.map((v) => `{{${v}}}`).join(" and ")} there.`;
      expect(cleanWhatsappTemplate({ ...PURCHASE, kind, body: text }).error).toBeUndefined();
      expect(fillTemplate(text)).not.toMatch(/\{\{/);
    }
    expect(variablesIn("Hi {{name}}, {{offer}} for {{name}}.")).toEqual(["name", "offer"]);
  });

  it("goes to WhatsApp with named blanks, an example for each, and its button", async () => {
    const creator = await connected();
    expect(await createWhatsappTemplate(creator.id, { ...PURCHASE, buttonText: "Start learning", buttonUrl: "https://x.test/learn" })).toEqual({ ok: true });
    expect(remote.templates[0]).toMatchObject({
      number_id: "num_1",
      name: "order_confirmed",
      category: "UTILITY",
      parameter_format: "named",
      body: { text: PURCHASE.body, examples: { name: "Asha", offer: "Photography Bundle" } },
      buttons: [{ type: "URL", text: "Start learning", url: "https://x.test/learn" }],
    });
    const { templates } = await getWhatsapp(creator.id);
    expect(templates).toHaveLength(1);
    expect(templates[0]).toMatchObject({ kind: "PURCHASE_CONFIRMATION", name: "order_confirmed", status: "PENDING", buttonText: "Start learning" });
  });

  it("can carry an image, a PDF or a video: WhatsApp reviews it, and every message brings it along", async () => {
    process.env.R2_PUBLIC_URL = "https://files.example.test";
    const creator = await connected();
    const { offer } = await makeOffer(creator);
    const mine = `https://files.example.test/whatsapp/${creator.id}/a.pdf`;
    // Someone else's file, or no file at all, is refused.
    expect((await createWhatsappTemplate(creator.id, { ...PURCHASE, headerType: "DOCUMENT", headerUrl: "https://files.example.test/whatsapp/other/a.pdf" })).fieldErrors).toHaveProperty("headerType");
    expect((await createWhatsappTemplate(creator.id, { ...PURCHASE, headerType: "IMAGE", headerUrl: "" })).fieldErrors).toHaveProperty("headerType");
    expect((await createWhatsappTemplate(creator.id, { ...PURCHASE, headerType: "AUDIO", headerUrl: mine })).fieldErrors).toHaveProperty("headerType");
    expect(remote.templates).toHaveLength(0);

    await live(creator, { ...PURCHASE, headerType: "DOCUMENT", headerUrl: mine, headerName: "Welcome guide.pdf" });
    expect(remote.templates[0].header).toEqual({ format: "document", example_url: mine });
    expect((await getWhatsapp(creator.id)).templates[0]).toMatchObject({ headerType: "DOCUMENT", headerUrl: mine, headerName: "Welcome guide.pdf" });
    const order = await db.order.create({ data: { offerId: offer.id, buyerName: "Asha Rao", buyerEmail: "asha@example.test", buyerPhone: "+919876543210", amountInr: 100, status: "PAID" } });
    await sendPurchaseWhatsapp({ order, offerTitle: "O" });
    expect(remote.sent[0].template.header).toEqual({ document: { link: mine, filename: "Welcome guide.pdf" } });
  });

  it("stores an uploaded file only when it really is the chosen kind and within WhatsApp's size limit", async () => {
    process.env.R2_PUBLIC_URL = "https://files.example.test";
    const put = vi.fn(async (key) => `https://files.example.test/${key}`);
    const file = (bytes, name, size) => ({ name, size: size ?? bytes.length, arrayBuffer: async () => Uint8Array.from(bytes).buffer });
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
    const pdf = [...Buffer.from("%PDF-1.7 hello")];
    const mp4 = [0, 0, 0, 24, ...Buffer.from("ftypmp42"), 0, 0];

    const image = await saveAttachment("c1", "IMAGE", file(png, "banner.png"), put);
    expect(image).toEqual({ url: expect.stringMatching(/^https:\/\/files\.example\.test\/whatsapp\/c1\/[0-9a-f-]+\.png$/), name: "banner.png" });
    expect(image.url.startsWith(attachmentFolder("c1"))).toBe(true);
    expect((await saveAttachment("c1", "DOCUMENT", file(pdf, "guide.pdf"), put)).url).toMatch(/\.pdf$/);
    expect((await saveAttachment("c1", "VIDEO", file(mp4, "intro.mp4"), put)).url).toMatch(/\.mp4$/);
    expect(put).toHaveBeenCalledTimes(3);

    expect(await saveAttachment("c1", "IMAGE", file(pdf, "fake.png"), put)).toHaveProperty("error"); // a PDF named .png
    expect(await saveAttachment("c1", "IMAGE", file(png, "big.png", 6 * 1024 * 1024), put)).toHaveProperty("error");
    expect(await saveAttachment("c1", "AUDIO", file(png, "a.png"), put)).toHaveProperty("error");
    expect(await saveAttachment("c1", "IMAGE", null, put)).toHaveProperty("error");
    expect(put).toHaveBeenCalledTimes(3);
  });

  it("needs a connected number and a name the school has not used", async () => {
    const { creator } = await makeCreator();
    expect(await createWhatsappTemplate(creator.id, PURCHASE)).toEqual({ error: "Connect your WhatsApp number first." });
    remote.workspace = true;
    await syncWhatsapp(creator.id);
    expect(await createWhatsappTemplate(creator.id, PURCHASE)).toEqual({ ok: true });
    expect((await createWhatsappTemplate(creator.id, PURCHASE)).fieldErrors).toHaveProperty("name");
    // A name that only WhatsApp still knows is refused the same way.
    remote.templates.push({ name: "old_one", status: "APPROVED" });
    expect((await createWhatsappTemplate(creator.id, { ...PURCHASE, name: "old_one" })).fieldErrors).toHaveProperty("name");
    expect(await db.whatsappTemplate.count()).toBe(1);
  });

  it("shows WhatsApp's own words when it does not accept the wording", async () => {
    const creator = await connected();
    engazo.mockImplementationOnce(async () => {
      throw new EngazoError(422, { code: "graph_error", message: "Too many variables for the length" });
    });
    expect(await createWhatsappTemplate(creator.id, PURCHASE)).toEqual({ error: "WhatsApp did not accept this template: Too many variables for the length" });
    expect(await db.whatsappTemplate.count()).toBe(0);
  });
});

describe("an event", () => {
  it("takes only an approved template written for it, and can be on only with one", async () => {
    const creator = await connected();
    await createWhatsappTemplate(creator.id, PURCHASE);
    const template = await db.whatsappTemplate.findFirst();
    expect(await setWhatsappEnabled(creator.id, "PURCHASE_CONFIRMATION", true)).toHaveProperty("error"); // nothing chosen
    expect(await chooseWhatsappTemplate(creator.id, "PURCHASE_CONFIRMATION", template.id)).toHaveProperty("error"); // not approved yet
    remote.templates[0].status = "APPROVED";
    await syncWhatsapp(creator.id);
    expect(await chooseWhatsappTemplate(creator.id, "COURSE_COMPLETED", template.id)).toHaveProperty("error"); // another event's
    const other = await makeCreator();
    expect(await chooseWhatsappTemplate(other.creator.id, "PURCHASE_CONFIRMATION", template.id)).toHaveProperty("error"); // another school's
    expect(await chooseWhatsappTemplate(creator.id, "PURCHASE_CONFIRMATION", template.id)).toEqual({ ok: true });
    expect(await setWhatsappEnabled(creator.id, "PURCHASE_CONFIRMATION", true)).toEqual({ ok: true });
    expect(await event(creator.id, "PURCHASE_CONFIRMATION")).toMatchObject({ enabled: true, templateId: template.id });
  });

  it("lists a template made in WhatsApp Manager too, once, and refreshes it", async () => {
    const creator = await connected();
    remote.templates.push({ name: "made_in_meta", category: "MARKETING", status: "APPROVED", body: { text: "Hello {{1}}" }, buttons: [{ type: "URL", text: "Open", url: "https://example.test" }] });
    await syncWhatsapp(creator.id);
    await syncWhatsapp(creator.id);
    expect(engazo).toHaveBeenCalledWith("POST", "/templates/sync", { school: creator.id, body: {} });
    const rows = (await getWhatsapp(creator.id)).templates;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "made_in_meta", kind: "imported", category: "MARKETING", status: "APPROVED", body: "Hello {{1}}", buttonText: "Open", buttonUrl: "https://example.test" });
    remote.templates[0].status = "PAUSED";
    await syncWhatsapp(creator.id);
    expect((await getWhatsapp(creator.id)).templates[0].status).toBe("PAUSED");
    // It belongs to no event, so it cannot be picked for one.
    expect(await chooseWhatsappTemplate(creator.id, "PURCHASE_CONFIRMATION", rows[0].id)).toHaveProperty("error");
  });

  it("fills the numbered blanks of a template made in WhatsApp Manager as the school matched them", async () => {
    const t = await ready();
    remote.templates.push({ name: "meta_hello", category: "UTILITY", status: "APPROVED", body: { text: "Hi {{1}}, welcome to {{2}}." } });
    await syncWhatsapp(t.creator.id);
    const imported = await db.whatsappTemplate.findFirst({ where: { name: "meta_hello" } });
    const kind = "PURCHASE_CONFIRMATION";
    // Every blank needs a detail, and one the event has.
    expect(await chooseWhatsappTemplate(t.creator.id, kind, imported.id)).toHaveProperty("error");
    expect(await chooseWhatsappTemplate(t.creator.id, kind, imported.id, { 1: "name", 2: "workshop" })).toHaveProperty("error");
    expect(await chooseWhatsappTemplate(t.creator.id, kind, imported.id, { 1: "name", 2: "course" })).toEqual({ ok: true });
    expect(await event(t.creator.id, kind)).toMatchObject({ templateId: imported.id, variableMap: { 1: "name", 2: "course" } });
    expect(await setWhatsappEnabled(t.creator.id, kind, true, ago(DAY))).toEqual({ ok: true });
    const order = await t.order();
    expect(await sendPurchaseWhatsapp({ order, offerTitle: "Photography Basics" })).toEqual({ status: "SENT" });
    expect(remote.sent[0].template).toMatchObject({ name: "meta_hello", body_values: ["Asha", expect.any(String)] });
    // Going back to a template written here forgets the matching.
    const own = await db.whatsappTemplate.findFirst({ where: { name: "order_confirmed" } });
    expect(await chooseWhatsappTemplate(t.creator.id, kind, own.id)).toEqual({ ok: true });
    expect((await event(t.creator.id, kind)).variableMap ?? null).toBeNull();
  });

  it("goes off when WhatsApp rejects its template", async () => {
    const t = await ready();
    remote.templates[0] = { name: "order_confirmed", status: "REJECTED", rejected_reason: "Too promotional" };
    await syncWhatsapp(t.creator.id);
    expect((await getWhatsapp(t.creator.id)).templates[0]).toMatchObject({ status: "REJECTED", rejectedReason: "Too promotional" });
    expect((await event(t.creator.id, "PURCHASE_CONFIRMATION")).enabled).toBe(false);
  });
});

describe("the purchase message", () => {
  it("goes once, to the buyer's phone, with the blanks the template uses", async () => {
    const t = await ready();
    const order = await t.order();
    expect(await sendPurchaseWhatsapp({ order, offerTitle: "Photography Basics" })).toEqual({ status: "SENT" });
    expect(await sendPurchaseWhatsapp({ order, offerTitle: "Photography Basics" })).toEqual({ status: "DUPLICATE" });
    expect(remote.sent).toEqual([{ to: "+919876543210", template: { name: "order_confirmed", body_values: { name: "Asha", offer: "Photography Basics" } }, key: `PURCHASE_CONFIRMATION:${order.id}` }]);
    expect((await event(t.creator.id, "PURCHASE_CONFIRMATION")).sent).toBe(1);
  });

  it("is not sent while switched off, for the demo school, or without a phone number", async () => {
    const t = await ready();
    await setWhatsappEnabled(t.creator.id, "PURCHASE_CONFIRMATION", false);
    expect(await sendPurchaseWhatsapp({ order: await t.order(), offerTitle: "O" })).toEqual({ status: "OFF" });
    await setWhatsappEnabled(t.creator.id, "PURCHASE_CONFIRMATION", true);

    await db.creator.update({ where: { id: t.creator.id }, data: { isDemo: true } });
    expect(await sendPurchaseWhatsapp({ order: await t.order(), offerTitle: "O" })).toEqual({ status: "OFF" });
    await db.creator.update({ where: { id: t.creator.id }, data: { isDemo: false } });

    expect(await sendPurchaseWhatsapp({ order: await t.order({ buyerPhone: "" }), offerTitle: "O" })).toEqual({ status: "SKIPPED", reason: "no_phone" });
    expect(remote.sent).toHaveLength(0);
  });

  it("is skipped for good when the person opted out, and can be tried again when Engazo did not answer", async () => {
    const t = await ready();
    const order = await t.order();
    remote.failWith = new EngazoError(0, { code: "no_answer" });
    expect(await sendPurchaseWhatsapp({ order, offerTitle: "O" })).toMatchObject({ status: "FAILED" });
    remote.failWith = null;
    expect(await sendPurchaseWhatsapp({ order, offerTitle: "O" })).toEqual({ status: "SENT" });

    const second = await t.order();
    remote.failWith = new EngazoError(422, { code: "opted_out" });
    expect(await sendPurchaseWhatsapp({ order: second, offerTitle: "O" })).toEqual({ status: "SKIPPED", reason: "opted_out" });
    remote.failWith = null;
    expect(await sendPurchaseWhatsapp({ order: second, offerTitle: "O" })).toEqual({ status: "DUPLICATE" });
  });

  it("never stops the receipt email, whatever happens at Engazo", async () => {
    const t = await ready();
    engazo.mockImplementation(async () => {
      throw new Error("boom");
    });
    expect(await sendAccessEmail({ order: await t.order(), offerTitle: "O", creatorName: "C" })).toBe(true);
  });
});

describe("the refund message", () => {
  it("goes to the buyer once, with the offer and the amount, when the order is refunded", async () => {
    const creator = await connected();
    const { offer } = await makeOffer(creator);
    await live(creator, { kind: "REFUND_PROCESSED", name: "refund_done", category: "UTILITY", body: "Hi {{name}}, your refund of {{amount}} for {{offer}} is on its way. Thank you.", buttonText: "", buttonUrl: "" });
    const order = await db.order.create({
      data: { offerId: offer.id, buyerName: "Asha Rao", buyerEmail: "asha@example.test", buyerPhone: "+919876543210", amountInr: 49_900, status: "PAID", razorpayPaymentId: "pay_refund_1" },
    });
    expect(await refundOrder({ paymentId: "pay_refund_1" })).toEqual({ changed: true });
    expect(await refundOrder({ paymentId: "pay_refund_1" })).toEqual({ changed: false });
    expect(remote.sent).toHaveLength(1);
    expect(remote.sent[0]).toMatchObject({ to: "+919876543210", key: `REFUND_PROCESSED:${order.id}`, template: { name: "refund_done", body_values: { name: "Asha", offer: offer.title } } });
    expect(remote.sent[0].template.body_values.amount).toContain("499");
  });

  it("never stops a refund, whatever happens at Engazo", async () => {
    const creator = await connected();
    const { offer } = await makeOffer(creator);
    await live(creator, { kind: "REFUND_PROCESSED", name: "refund_done", category: "UTILITY", body: "Hi {{name}}, your refund is on its way. Thank you.", buttonText: "", buttonUrl: "" });
    await db.order.create({ data: { offerId: offer.id, buyerName: "A", buyerEmail: "a@example.test", buyerPhone: "+919876543210", amountInr: 100, status: "PAID", razorpayPaymentId: "pay_refund_2" } });
    engazo.mockImplementation(async () => {
      throw new Error("boom");
    });
    expect(await refundOrder({ paymentId: "pay_refund_2" })).toEqual({ changed: true });
    expect((await db.order.findFirst()).status).toBe("REFUNDED");
  });
});

describe("a marketing template", () => {
  it("goes only to someone who agreed at checkout, and says when they did", async () => {
    const creator = await connected();
    const { offer } = await makeOffer(creator);
    await live(creator, { ...PURCHASE, name: "welcome_offer", category: "MARKETING" });
    const order = (extra) => db.order.create({ data: { offerId: offer.id, buyerName: "Asha Rao", buyerPhone: "+919876543210", amountInr: 100, status: "PAID", ...extra } });

    expect(await sendPurchaseWhatsapp({ order: await order({ buyerEmail: "no@example.test" }), offerTitle: "O" })).toEqual({ status: "SKIPPED", reason: "not_opted_in" });
    expect(remote.sent).toHaveLength(0);

    const at = new Date("2026-12-01T10:00:00Z");
    expect(await sendPurchaseWhatsapp({ order: await order({ buyerEmail: "yes@example.test", whatsappConsentAt: at }), offerTitle: "O" })).toEqual({ status: "SENT" });
    expect(remote.sent[0].consent).toEqual({ source: "lms_checkout", at: at.toISOString() });
  });
});

describe("the scheduled run", () => {
  const checks = { checkPaid: async () => false, checkFailed: async () => false };

  it("sends a course milestone once, to the student's phone, only when reached after it was switched on", async () => {
    const creator = await connected();
    const { courses } = await makeOffer(creator);
    const section = await db.module.create({ data: { courseId: courses[0].id, title: "S", position: 0 } });
    const lesson = await db.lesson.create({ data: { moduleId: section.id, title: "L", position: 0 } });
    const student = async (phone, doneAgo) => {
      const user = await db.user.update({ where: { id: (await makeUser()).id }, data: { phone } });
      await db.enrollment.create({ data: { userId: user.id, courseId: courses[0].id, createdAt: ago(30 * DAY) } });
      await db.lessonProgress.create({ data: { userId: user.id, lessonId: lesson.id, completedAt: ago(doneAgo) } });
      return user;
    };
    await student("+919000000001", 20 * DAY); // finished before the event was switched on
    const b = await student("+919000000002", HOUR);
    await student(null, HOUR); // no phone
    await live(creator, { kind: "COURSE_COMPLETED", name: "well_done", category: "UTILITY", body: "Well done {{name}}, you finished {{course}}. Keep going.", buttonText: "", buttonUrl: "" }, ago(2 * DAY));

    expect(await runWhatsappAutomations(checks)).toEqual({ sent: 1, failed: 0, skipped: 1 });
    expect(remote.sent).toEqual([{ to: "+919000000002", template: { name: "well_done", body_values: { name: "Test", course: courses[0].title } }, key: `COURSE_COMPLETED:${b.id}:${courses[0].id}` }]);
    expect(await runWhatsappAutomations(checks)).toEqual({ sent: 0, failed: 0, skipped: 0 });
    // The emails are a separate matter: none was taken on.
    expect(await db.emailSend.count()).toBe(0);
  });

  it("reminds someone who left checkout, after the wait, unless they paid", async () => {
    const creator = await connected();
    const { offer } = await makeOffer(creator);
    await live(creator, { kind: "PURCHASE_DROPOFF", name: "come_back", category: "UTILITY", body: "Hi {{name}}, your place in {{offer}} is still open: {{link}} today.", buttonText: "", buttonUrl: "" }, ago(2 * DAY));
    const order = (email, hoursAgo) =>
      db.order.create({ data: { offerId: offer.id, buyerName: "Bina Shah", buyerEmail: email, buyerPhone: "+919000000003", amountInr: 100, status: "CREATED", razorpayOrderId: `o_${email}`, createdAt: ago(hoursAgo * HOUR) } });
    await order("soon@example.test", 1); // too soon
    await order("left@example.test", 5);
    await order("paid@example.test", 5);
    const run = () => runWhatsappAutomations({ checkPaid: async (o) => o.buyerEmail === "paid@example.test", checkFailed: async () => false });
    expect(await run()).toEqual({ sent: 1, failed: 0, skipped: 1 });
    expect(remote.sent[0].template.body_values).toMatchObject({ name: "Bina", offer: offer.title });
    expect(remote.sent[0].template.body_values.link).toContain(`/c/${creator.slug}/${offer.slug}`);
    expect((await run()).sent).toBe(0);
  });

  it("tells buyers about a new workshop, one-off or repeating, even when the email for it is off", async () => {
    const creator = await connected();
    const { offer } = await makeOffer(creator);
    const user = await db.user.update({ where: { id: (await makeUser()).id }, data: { phone: "+919000000004" } });
    await db.order.create({ data: { offerId: offer.id, userId: user.id, buyerName: "S", buyerEmail: user.email, buyerPhone: "+919000000004", amountInr: 100, status: "PAID", paidAt: ago(DAY) } });
    const workshop = { title: "Live class", timezone: "Asia/Kolkata", durationMin: 90, recurrence: null, offers: [{ offerId: offer.id, excluded: false }] };
    const queue = (kind) => queueWorkshopNotice({ creator, kind, workshop, startsAt: new Date("2027-01-12T13:30:00Z") });

    expect(await queue("WORKSHOP_SCHEDULED")).toBe(false); // nothing is on
    await live(creator, { kind: "WORKSHOP_SCHEDULED", name: "new_workshop", category: "UTILITY", body: "Hi {{name}}, {{workshop}} is on {{date}} at {{time}} for {{duration}}. See you there.", buttonText: "", buttonUrl: "" }, ago(HOUR));
    expect(await queue("WORKSHOP_SCHEDULED")).toBe(true);
    expect(await queue("WORKSHOP_RECURRING")).toBe(true);

    expect(await runWhatsappAutomations(checks)).toEqual({ sent: 2, failed: 0, skipped: 0 });
    expect(remote.sent[0]).toMatchObject({ to: "+919000000004", template: { name: "new_workshop", body_values: { name: "Test", workshop: "Live class", date: "Jan 12, 2027", time: "7:00 PM IST", duration: "1 hour 30 min" } } });
    expect((await runWhatsappAutomations(checks)).sent).toBe(0);
  });

  it("tells a student their certificate is ready, with the link to it, once", async () => {
    const creator = await connected();
    const { courses } = await makeOffer(creator);
    const user = await db.user.update({ where: { id: (await makeUser()).id }, data: { phone: "+919000000005" } });
    const certificate = (code, extra = {}) =>
      db.certificate.create({ data: { code, userId: user.id, courseId: courses[0].id, studentName: "Test Student", courseTitle: courses[0].title, creatorName: "C", title: "T", body: "B", ...extra } });
    await live(creator, { kind: "CERTIFICATE_READY", name: "certificate_ready", category: "UTILITY", body: "Well done {{name}}! Your certificate for {{course}} is ready: {{link}} today.", buttonText: "", buttonUrl: "" }, ago(HOUR));
    await certificate("CP-AAAA-BBBB");
    expect(await runWhatsappAutomations(checks)).toEqual({ sent: 1, failed: 0, skipped: 0 });
    expect(remote.sent[0].to).toBe("+919000000005");
    expect(remote.sent[0].template.body_values).toMatchObject({ name: "Test", course: courses[0].title });
    expect(remote.sent[0].template.body_values.link).toMatch(/\/certificates\/CP-AAAA-BBBB$/);
    expect((await runWhatsappAutomations(checks)).sent).toBe(0);
  });

  it("does not announce a certificate issued before the event was switched on, or one taken back", async () => {
    const creator = await connected();
    const { courses } = await makeOffer(creator);
    const a = await db.user.update({ where: { id: (await makeUser()).id }, data: { phone: "+919000000006" } });
    const b = await db.user.update({ where: { id: (await makeUser()).id }, data: { phone: "+919000000007" } });
    const base = { courseId: courses[0].id, studentName: "S", courseTitle: "C", creatorName: "C", title: "T", body: "B" };
    await db.certificate.create({ data: { ...base, code: "CP-OLD1-OLD1", userId: a.id, issuedAt: ago(3 * DAY) } });
    await db.certificate.create({ data: { ...base, code: "CP-REV1-REV1", userId: b.id, revokedAt: new Date() } });
    await live(creator, { kind: "CERTIFICATE_READY", name: "certificate_ready", category: "UTILITY", body: "Hi {{name}}, your certificate is ready. Well done.", buttonText: "", buttonUrl: "" }, ago(HOUR));
    expect(await runWhatsappAutomations(checks)).toEqual({ sent: 0, failed: 0, skipped: 0 });
  });

  it("does nothing while WhatsApp is off for the deployment", async () => {
    delete process.env.ENGAZO_API_KEY;
    expect(await runWhatsappAutomations(checks)).toEqual({ sent: 0, failed: 0, skipped: 0 });
  });
});

describe("events from Engazo", () => {
  const event = (type, data, extra = {}) => ({ id: `evt_${Math.random()}`, type, data, ...extra });

  it("follow a message to delivered and read, never backwards, and the same event counts once", async () => {
    const t = await ready();
    await sendPurchaseWhatsapp({ order: await t.order(), offerTitle: "O" });
    const row = () => db.whatsappSend.findFirst();
    const read = event("message.read", { message: { id: "msg_1" } });
    expect(await handleEngazoEvent(read)).toEqual({ ok: true });
    expect(await handleEngazoEvent(read)).toEqual({ duplicate: true });
    await handleEngazoEvent(event("message.delivered", { message: { id: "msg_1" } }));
    await handleEngazoEvent(event("message.failed", { message: { id: "msg_1", error: { code: "undeliverable" } } }));
    expect(await row()).toMatchObject({ status: "READ", reason: null });
    expect(await handleEngazoEvent(event("something.new", {}))).toEqual({ ignored: true });
  });

  it("records a failed message with its reason", async () => {
    const t = await ready();
    await sendPurchaseWhatsapp({ order: await t.order(), offerTitle: "O" });
    await handleEngazoEvent(event("message.failed", { message: { id: "msg_1", error: { code: "undeliverable" } } }));
    expect(await db.whatsappSend.findFirst()).toMatchObject({ status: "FAILED", reason: "undeliverable" });
    expect((await getWhatsapp(t.creator.id)).events[0].sent).toBe(0);
  });

  it("update the school's templates and number, and only that school's", async () => {
    const t = await ready();
    const other = await connected();
    await createWhatsappTemplate(other.id, { ...PURCHASE, name: "order_confirmed" }).catch(() => null);
    await handleEngazoEvent(event("template.paused", { template: { name: "order_confirmed", status: "PAUSED" } }, { external_id: t.creator.id }));
    expect((await getWhatsapp(t.creator.id)).templates[0].status).toBe("PAUSED");
    expect((await getWhatsapp(t.creator.id)).events[0].enabled).toBe(false);
    await handleEngazoEvent(event("template.approved", { template: { name: "order_confirmed", status: "APPROVED" } }, { external_id: t.creator.id }));
    expect((await getWhatsapp(t.creator.id)).templates[0].status).toBe("APPROVED");
    await handleEngazoEvent(event("number.payment_issue", { number: NUMBER }, { external_id: t.creator.id }));
    expect((await getWhatsapp(t.creator.id)).account.status).toBe("needs_payment_method");
    await handleEngazoEvent(event("number.disconnected", { number: NUMBER }, { external_id: t.creator.id }));
    expect((await getWhatsapp(t.creator.id)).account.status).toBe("disconnected");
    expect((await getWhatsapp(other.id)).account.status).toBe("connected");
    // A school we do not know is ignored.
    expect(await handleEngazoEvent(event("number.disconnected", { number: NUMBER }, { external_id: "nobody" }))).toEqual({ ignored: true });
  });
});

describe("the webhook address", () => {
  const SECRET = "whsec_test";
  const call = (body, { secret = SECRET, at = Math.floor(Date.now() / 1000) } = {}) => {
    const raw = JSON.stringify(body);
    const v1 = createHmac("sha256", secret).update(`${at}.${raw}`).digest("hex");
    return POST(new Request("https://x.test/api/webhooks/engazo", { method: "POST", body: raw, headers: { "engazo-signature": `t=${at},v1=${v1}` } }));
  };

  it("accepts only what Engazo signed, and not an old signature", async () => {
    process.env.ENGAZO_WEBHOOK_SECRET = SECRET;
    expect((await call({ id: "evt_1", type: "ping", data: {} })).status).toBe(200);
    expect((await call({ id: "evt_2", type: "ping", data: {} }, { secret: "wrong" })).status).toBe(400);
    expect((await call({ id: "evt_3", type: "ping", data: {} }, { at: Math.floor(Date.now() / 1000) - 3600 })).status).toBe(400);
    delete process.env.ENGAZO_WEBHOOK_SECRET;
    expect((await call({ id: "evt_4", type: "ping", data: {} })).status).toBe(400);
  });
});

describe("the business profile", () => {
  const FORM = { about: "Open every day, 9 to 6", description: "", address: "", email: "hello@example.test", websites: ["https://example.test", ""], vertical: "EDU" };

  it("checks the form against WhatsApp's limits", () => {
    expect(cleanProfile(FORM).ok).toMatchObject({ about: "Open every day, 9 to 6", websites: ["https://example.test"] });
    expect(cleanProfile({ ...FORM, about: "" }).fieldErrors).toHaveProperty("about"); // about cannot be cleared
    expect(cleanProfile({ ...FORM, about: "x".repeat(140) }).fieldErrors).toHaveProperty("about");
    expect(cleanProfile({ ...FORM, email: "nope" }).fieldErrors).toHaveProperty("email");
    expect(cleanProfile({ ...FORM, websites: ["a.com"] }).fieldErrors).toHaveProperty("websites");
    expect(cleanProfile({ ...FORM, websites: ["https://a.test", "https://b.test", "https://c.test"] }).fieldErrors).toHaveProperty("websites");
  });

  it("is read from WhatsApp and saved there, with a picture only from this school's folder", async () => {
    const creator = await connected();
    expect(await getWhatsappProfile(creator.id)).toMatchObject({ about: "Hello" });
    expect((await saveWhatsappProfile(creator.id, { ...FORM, about: "" })).fieldErrors).toHaveProperty("about");
    expect(await saveWhatsappProfile(creator.id, FORM, "https://elsewhere.test/me.png")).toEqual({ error: "Upload the picture again." });
    const mine = attachmentFolder(creator.id) + "profile-1.png";
    const res = await saveWhatsappProfile(creator.id, FORM, mine);
    expect(res.ok).toBe(true);
    expect(engazo).toHaveBeenCalledWith("PATCH", expect.stringMatching(/\/numbers\/.+\/profile$/), { school: creator.id, body: expect.objectContaining({ about: "Open every day, 9 to 6", picture_url: mine }) });
    // Without a new picture the picture is left alone.
    await saveWhatsappProfile(creator.id, FORM);
    expect(engazo.mock.calls.filter((c) => c[0] === "PATCH").at(-1)[2].body).not.toHaveProperty("picture_url");
  });

  it("needs a connected number", async () => {
    const { creator } = await makeCreator();
    expect(await getWhatsappProfile(creator.id)).toBeNull();
    expect(await saveWhatsappProfile(creator.id, FORM)).toEqual({ error: "Connect your WhatsApp number first." });
  });

  it("takes only a square JPG or PNG of 640 pixels or more", async () => {
    const png = (w, h) => {
      const b = Buffer.alloc(40);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]).copy(b);
      b.writeUInt32BE(w, 16);
      b.writeUInt32BE(h, 20);
      return b;
    };
    const file = (b) => ({ name: "me.png", size: b.length, arrayBuffer: async () => Uint8Array.from(b).buffer });
    const put = vi.fn(async (key) => `https://files.test/${key}`);
    expect((await saveProfilePicture("c1", file(png(800, 800)), put)).url).toMatch(/whatsapp\/c1\/profile-.+\.png$/);
    expect(await saveProfilePicture("c1", file(png(500, 500)), put)).toHaveProperty("error"); // too small
    expect(await saveProfilePicture("c1", file(png(1000, 700)), put)).toHaveProperty("error"); // not square
    expect(await saveProfilePicture("c1", file(Buffer.from("%PDF-1.4 hello world")), put)).toHaveProperty("error");
    expect(put).toHaveBeenCalledTimes(1);
  });
});
