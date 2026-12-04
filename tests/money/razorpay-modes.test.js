import { createHmac } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { orderMode, paymentsConfigured, publicKeyId, verifyPaymentSignature, webhookMode } from "@/lib/razorpay";
import { reconcileOrders } from "@/lib/reconcile";
import { startCheckout } from "@/app/c/actions";
import { POST as webhook } from "@/app/api/webhooks/razorpay/route";
import { resetDb, makeCreator, makeOffer, makePendingOrder } from "../helpers/factory.js";

// The Razorpay SDK is replaced by a fake that remembers which key each client was built with.
const sdk = vi.hoisted(() => ({ clients: [], orders: [], lookups: [] }));
vi.mock("razorpay", () => ({
  default: class FakeRazorpay {
    constructor(opts) {
      this.keyId = opts.key_id;
      sdk.clients.push(opts);
      this.orders = {
        create: async (body) => {
          sdk.orders.push({ keyId: opts.key_id, body });
          return { id: `order_fake_${sdk.orders.length}` };
        },
        fetchPayments: async (id) => {
          sdk.lookups.push({ keyId: opts.key_id, id });
          return { items: [{ id: `pay_for_${id}`, status: "captured", amount: 99_900 }] };
        },
      };
    }
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("@/lib/purchase-email", () => ({ sendAccessEmail: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());

const NAMES = [
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "RAZORPAY_TEST_KEY_ID",
  "RAZORPAY_TEST_KEY_SECRET",
  "RAZORPAY_TEST_WEBHOOK_SECRET",
];
const saved = {};
const hmac = (secret, text) => createHmac("sha256", secret).update(text).digest("hex");

function setLiveKeys() {
  process.env.RAZORPAY_KEY_ID = "rzp_live_AAA";
  process.env.RAZORPAY_KEY_SECRET = "live-key-secret";
  process.env.RAZORPAY_WEBHOOK_SECRET = "live-webhook-secret";
}
function setTestKeys() {
  process.env.RAZORPAY_TEST_KEY_ID = "rzp_test_BBB";
  process.env.RAZORPAY_TEST_KEY_SECRET = "test-key-secret";
  process.env.RAZORPAY_TEST_WEBHOOK_SECRET = "test-webhook-secret";
}

beforeEach(async () => {
  for (const n of NAMES) {
    saved[n] = process.env[n];
    delete process.env[n];
  }
  sdk.clients.length = 0;
  sdk.orders.length = 0;
  sdk.lookups.length = 0;
  await resetDb();
});
afterEach(() => {
  for (const n of NAMES) {
    if (saved[n] === undefined) delete process.env[n];
    else process.env[n] = saved[n];
  }
});
afterAll(() => db.$disconnect());

describe("keys per mode", () => {
  it("test payments are configured only by the test keys, never by the live ones", () => {
    setLiveKeys();
    expect(paymentsConfigured()).toBe(true);
    expect(paymentsConfigured("test")).toBe(false);
    expect(publicKeyId("test")).toBe(null);

    process.env.RAZORPAY_TEST_KEY_ID = "rzp_test_BBB";
    expect(paymentsConfigured("test")).toBe(false); // the secret is still missing

    setTestKeys();
    expect(paymentsConfigured("test")).toBe(true);
    expect(publicKeyId("test")).toBe("rzp_test_BBB");
    expect(publicKeyId()).toBe("rzp_live_AAA");
  });

  it("a live key pasted in as the test key is not a test key", () => {
    process.env.RAZORPAY_TEST_KEY_ID = "rzp_live_CCC";
    process.env.RAZORPAY_TEST_KEY_SECRET = "oops-live-secret";
    expect(paymentsConfigured("test")).toBe(false);
    expect(publicKeyId("test")).toBe(null);
    expect(verifyPaymentSignature({ orderId: "o", paymentId: "p", signature: hmac("oops-live-secret", "o|p"), mode: "test" })).toBe(false);
  });

  it("live payments are not configured by the test keys alone", () => {
    setTestKeys();
    expect(paymentsConfigured()).toBe(false);
    expect(paymentsConfigured("live")).toBe(false);
    expect(publicKeyId()).toBe(null);
  });

  it("an order's mode follows its testMode flag", () => {
    expect(orderMode({ testMode: true })).toBe("test");
    expect(orderMode({ testMode: false })).toBe("live");
  });
});

describe("which key a webhook was signed with", () => {
  const raw = JSON.stringify({ event: "payment.captured" });

  it("names the mode of the secret that signed it", () => {
    setLiveKeys();
    setTestKeys();
    expect(webhookMode(raw, hmac("live-webhook-secret", raw))).toBe("live");
    expect(webhookMode(raw, hmac("test-webhook-secret", raw))).toBe("test");
    expect(webhookMode(raw, hmac("some-other-secret", raw))).toBe(null);
    expect(webhookMode(raw, undefined)).toBe(null);
  });

  it("knows nothing about a mode whose secret is not set", () => {
    setLiveKeys();
    expect(webhookMode(raw, hmac("test-webhook-secret", raw))).toBe(null);
  });
});

describe("payment signatures", () => {
  it("are checked against the key secret of the order's own mode", () => {
    setLiveKeys();
    setTestKeys();
    const base = { orderId: "order_1", paymentId: "pay_1" };
    const madeWith = (secret) => hmac(secret, "order_1|pay_1");

    expect(verifyPaymentSignature({ ...base, signature: madeWith("test-key-secret"), mode: "test" })).toBe(true);
    expect(verifyPaymentSignature({ ...base, signature: madeWith("live-key-secret"), mode: "test" })).toBe(false);
    expect(verifyPaymentSignature({ ...base, signature: madeWith("live-key-secret") })).toBe(true);
    expect(verifyPaymentSignature({ ...base, signature: madeWith("test-key-secret") })).toBe(false);
  });

  it("fail when the mode has no keys, rather than using the other mode's", () => {
    setLiveKeys();
    const signature = hmac("live-key-secret", "order_1|pay_1");
    expect(verifyPaymentSignature({ orderId: "order_1", paymentId: "pay_1", signature, mode: "test" })).toBe(false);
  });
});

describe("checkout", () => {
  const buyer = { name: "A Buyer", email: "buyer@example.test", phone: "+919876543210" };

  async function offerFor({ demo }) {
    const { creator } = await makeCreator();
    if (demo) await db.creator.update({ where: { id: creator.id }, data: { isDemo: true } });
    const { offer } = await makeOffer(creator);
    return offer;
  }

  it("uses the test keys for the demo school and marks the order as a test order", async () => {
    setLiveKeys();
    setTestKeys();
    const offer = await offerFor({ demo: true });

    const res = await startCheckout(offer.id, buyer);

    expect(res.ok).toBe(true);
    expect(res.payment.keyId).toBe("rzp_test_BBB");
    expect(sdk.orders.map((o) => o.keyId)).toEqual(["rzp_test_BBB"]);
    const order = await db.order.findFirst();
    expect(order.testMode).toBe(true);
    expect(order.razorpayOrderId).toBe(res.payment.orderId);
  });

  it("uses the live keys for everyone else", async () => {
    setLiveKeys();
    setTestKeys();
    const offer = await offerFor({ demo: false });

    const res = await startCheckout(offer.id, buyer);

    expect(res.ok).toBe(true);
    expect(res.payment.keyId).toBe("rzp_live_AAA");
    expect(sdk.orders.map((o) => o.keyId)).toEqual(["rzp_live_AAA"]);
    expect((await db.order.findFirst()).testMode).toBe(false);
  });

  it("does not fall back to the live keys when the demo school has no test keys", async () => {
    setLiveKeys();
    const offer = await offerFor({ demo: true });

    const res = await startCheckout(offer.id, buyer);

    expect(res.error).toBe("Payments are not available right now. Please try again later.");
    expect(sdk.clients).toHaveLength(0);
    expect(await db.order.count()).toBe(0);
  });

  it("refuses the demo school's checkout when the test key id is really a live key", async () => {
    setLiveKeys();
    process.env.RAZORPAY_TEST_KEY_ID = "rzp_live_CCC";
    process.env.RAZORPAY_TEST_KEY_SECRET = "oops-live-secret";
    const offer = await offerFor({ demo: true });

    const res = await startCheckout(offer.id, buyer);

    expect(res.error).toBe("Payments are not available right now. Please try again later.");
    expect(sdk.clients).toHaveLength(0);
    expect(await db.order.count()).toBe(0);
  });

  it("does not fall back to the test keys for a normal creator when live keys are missing", async () => {
    setTestKeys();
    const offer = await offerFor({ demo: false });

    const res = await startCheckout(offer.id, buyer);

    expect(res.error).toBe("Payments are not available right now. Please try again later.");
    expect(sdk.clients).toHaveLength(0);
    expect(await db.order.count()).toBe(0);
  });
});

describe("the Razorpay webhook", () => {
  async function pendingOrder({ testMode }) {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 99_900 });
    const order = await makePendingOrder(offer, { amountInr: 99_900 });
    return db.order.update({ where: { id: order.id }, data: { testMode } });
  }
  const captured = (order) =>
    JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_77", order_id: order.razorpayOrderId, amount: order.amountInr } } },
    });
  const post = (raw, secret) =>
    webhook(new Request("http://localhost/api/webhooks/razorpay", { method: "POST", body: raw, headers: { "x-razorpay-signature": hmac(secret, raw) } }));

  it("ignores a test-signed payment for a live order", async () => {
    setLiveKeys();
    setTestKeys();
    const order = await pendingOrder({ testMode: false });
    const raw = captured(order);

    const res = await post(raw, "test-webhook-secret");

    expect(await res.json()).toEqual({ ok: true, ignored: "mode mismatch" });
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("CREATED");
  });

  it("ignores a live-signed payment for a test order", async () => {
    setLiveKeys();
    setTestKeys();
    const order = await pendingOrder({ testMode: true });
    const raw = captured(order);

    const res = await post(raw, "live-webhook-secret");

    expect(await res.json()).toEqual({ ok: true, ignored: "mode mismatch" });
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("CREATED");
  });

  it("completes a test order when the test secret signed it", async () => {
    setLiveKeys();
    setTestKeys();
    const order = await pendingOrder({ testMode: true });

    const res = await post(captured(order), "test-webhook-secret");

    expect(res.status).toBe(200);
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("PAID");
  });

  it("still completes a live order signed with the live secret", async () => {
    setLiveKeys();
    setTestKeys();
    const order = await pendingOrder({ testMode: false });

    await post(captured(order), "live-webhook-secret");

    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("PAID");
  });

  it("rejects a body signed with neither secret", async () => {
    setLiveKeys();
    setTestKeys();
    const order = await pendingOrder({ testMode: false });

    const res = await post(captured(order), "guess");

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid signature" });
  });

  it("answers 400 when no webhook secret is set at all", async () => {
    const order = await pendingOrder({ testMode: false });
    const res = await post(captured(order), "anything");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "webhook secret is not set" });
  });

  it("applies the same mode check to refunds", async () => {
    setLiveKeys();
    setTestKeys();
    const order = await pendingOrder({ testMode: false });
    const { completePaidOrder } = await import("@/lib/fulfil");
    await completePaidOrder({ orderId: order.id, paymentId: "pay_77" });
    const raw = JSON.stringify({
      event: "refund.processed",
      payload: { payment: { entity: { id: "pay_77", amount: 99_900, amount_refunded: 99_900, refund_status: "full" } } },
    });

    const wrong = await post(raw, "test-webhook-secret");
    expect(await wrong.json()).toEqual({ ok: true, ignored: "mode mismatch" });
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("PAID");

    const right = await post(raw, "live-webhook-secret");
    expect((await right.json()).refunded).toBe(true);
    expect((await db.order.findUnique({ where: { id: order.id } })).status).toBe("REFUNDED");
  });
});

describe("the missed-payment check", () => {
  async function unpaid({ testMode }) {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { priceInr: 99_900 });
    const order = await makePendingOrder(offer, { amountInr: 99_900 });
    return db.order.update({ where: { id: order.id }, data: { testMode, createdAt: new Date(Date.now() - 30 * 60 * 1000) } });
  }

  it("asks Razorpay with the keys of each order's own mode", async () => {
    setLiveKeys();
    setTestKeys();
    const live = await unpaid({ testMode: false });
    const test = await unpaid({ testMode: true });

    const result = await reconcileOrders();

    expect(result).toMatchObject({ checked: 2, completed: 2 });
    const keyFor = (o) => sdk.lookups.find((l) => l.id === o.razorpayOrderId).keyId;
    expect(keyFor(live)).toBe("rzp_live_AAA");
    expect(keyFor(test)).toBe("rzp_test_BBB");
  });

  it("leaves test orders alone when there are no test keys, instead of using the live ones", async () => {
    setLiveKeys();
    const test = await unpaid({ testMode: true });

    await reconcileOrders();

    expect(sdk.lookups).toHaveLength(0);
    expect((await db.order.findUnique({ where: { id: test.id } })).status).toBe("CREATED");
  });

  it("leaves live orders alone when only the test keys are set", async () => {
    setTestKeys();
    const live = await unpaid({ testMode: false });

    await reconcileOrders();

    expect(sdk.lookups).toHaveLength(0);
    expect((await db.order.findUnique({ where: { id: live.id } })).status).toBe("CREATED");
  });
});
