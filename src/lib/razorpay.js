import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";

// Every payment goes through the platform's own Razorpay account. The keys live in environment
// variables on the server (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET) and the
// secrets are never sent to the browser. Only the public Key ID goes to the payment window.
//
// There are two modes. "live" is the real account and is what everything uses unless it asks for
// more. "test" uses a separate set of Razorpay test keys (RAZORPAY_TEST_KEY_ID,
// RAZORPAY_TEST_KEY_SECRET, RAZORPAY_TEST_WEBHOOK_SECRET) and exists only for the demo school, so
// nobody can spend real money there. A mode never borrows the other's keys: if the test keys are
// missing, test payments are simply unavailable.

function keys(mode = "live") {
  const test = mode === "test";
  const keyId = process.env[test ? "RAZORPAY_TEST_KEY_ID" : "RAZORPAY_KEY_ID"];
  const keySecret = process.env[test ? "RAZORPAY_TEST_KEY_SECRET" : "RAZORPAY_KEY_SECRET"];
  if (!keyId || !keySecret) return null;
  // The demo school must never be able to take real money, even by a pasted-in mistake: only a
  // key Razorpay itself marks as a test key counts as a test key.
  if (test && !keyId.startsWith("rzp_test_")) return null;
  return { keyId, keySecret };
}

function webhookSecretFor(mode) {
  return process.env[mode === "test" ? "RAZORPAY_TEST_WEBHOOK_SECRET" : "RAZORPAY_WEBHOOK_SECRET"];
}

export const paymentsConfigured = (mode = "live") => keys(mode) !== null;
export const publicKeyId = (mode = "live") => keys(mode)?.keyId ?? null;
// What the live keys look like (the admin page shows it). It never looks at the test keys.
export const keyMode = () => (String(keys()?.keyId ?? "").startsWith("rzp_live_") ? "live" : "test");

// Which keys an order was (or must be) paid with, decided once when the order was created.
export const orderMode = (order) => (order?.testMode ? "test" : "live");

function client(mode = "live") {
  const k = keys(mode);
  if (!k) throw new Error(`Razorpay ${mode} keys are not set on the server`);
  return new Razorpay({ key_id: k.keyId, key_secret: k.keySecret });
}

// ---------------------------------------------------------------- signatures

function safeEqual(expected, given) {
  const a = Buffer.from(String(expected), "utf8");
  const b = Buffer.from(String(given ?? ""), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

// What the browser hands back after a payment: HMAC-SHA256 of "order_id|payment_id" with the Key
// Secret. A valid signature proves Razorpay confirmed that payment.
export function verifyPaymentSignature({ orderId, paymentId, signature, mode = "live" }) {
  const keySecret = keys(mode)?.keySecret;
  if (!keySecret) return false;
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqual(expected, signature);
}

// Webhook calls are signed with the webhook secret over the raw request body.
function verifyWebhookSignature(rawBody, signature, webhookSecret) {
  if (!webhookSecret) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

// Razorpay sends live and test events to the same URL. Which secret signed a call tells us which
// account it came from: "live", "test", or null when neither vouches for it.
export function webhookMode(rawBody, signature) {
  if (verifyWebhookSignature(rawBody, signature, webhookSecretFor("live"))) return "live";
  if (verifyWebhookSignature(rawBody, signature, webhookSecretFor("test"))) return "test";
  return null;
}

// ---------------------------------------------------------------- calls

// Creates the Razorpay order for a checkout. The amount always comes from our database, never from
// the browser.
export function createRazorpayOrder({ amountInr, receipt, notes, mode = "live" }) {
  return client(mode).orders.create({ amount: amountInr, currency: "INR", receipt, payment_capture: 1, notes });
}

// Refunds a payment in full (or partly when amountInr is given). Razorpay then sends
// refund.processed to the webhook, which updates our order and the creator's ledger.
export function refundRazorpayPayment(paymentId, { amountInr, notes, mode = "live" } = {}) {
  return client(mode).payments.refund(paymentId, { ...(amountInr ? { amount: amountInr } : {}), speed: "normal", notes });
}

// Every payment attempt on one Razorpay order (used to double-check orders we never heard back about).
export async function fetchOrderPayments(razorpayOrderId, mode = "live") {
  const res = await client(mode).orders.fetchPayments(razorpayOrderId);
  return res?.items ?? [];
}

// ---------------------------------------------------------------- payment links

// A one-off Razorpay payment link (the prepaid video credit on the Usage page). Razorpay hosts the page;
// when it is paid we hear about it as payment_link.paid on the webhook.
export function createPaymentLink({ amountInr, referenceId, description, callbackUrl, notes, mode = "live" }) {
  return client(mode).paymentLink.create({
    amount: amountInr,
    currency: "INR",
    accept_partial: false,
    reference_id: referenceId,
    description,
    ...(callbackUrl ? { callback_url: callbackUrl, callback_method: "get" } : {}),
    notes,
  });
}

export const fetchPaymentLink = (id, mode = "live") => client(mode).paymentLink.fetch(id);
