import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "node:crypto";

// Every payment goes through the platform's own Razorpay account. The keys live in environment
// variables on the server (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET) and the
// secrets are never sent to the browser. Only the public Key ID goes to the payment window.

function keys() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
}

export const paymentsConfigured = () => keys() !== null;
export const publicKeyId = () => keys()?.keyId ?? null;
export const keyMode = () => (String(keys()?.keyId ?? "").startsWith("rzp_live_") ? "live" : "test");

function client() {
  const k = keys();
  if (!k) throw new Error("Razorpay keys are not set on the server");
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
export function verifyPaymentSignature({ orderId, paymentId, signature, keySecret = keys()?.keySecret }) {
  if (!keySecret) return false;
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqual(expected, signature);
}

// Webhook calls are signed with the webhook secret over the raw request body.
export function verifyWebhookSignature(rawBody, signature, webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET) {
  if (!webhookSecret) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

// ---------------------------------------------------------------- calls

// Creates the Razorpay order for a checkout. The amount always comes from our database, never from
// the browser.
export function createRazorpayOrder({ amountInr, receipt, notes }) {
  return client().orders.create({ amount: amountInr, currency: "INR", receipt, payment_capture: 1, notes });
}

// Refunds a payment in full (or partly when amountInr is given). Razorpay then sends
// refund.processed to the webhook, which updates our order and the creator's ledger.
export function refundRazorpayPayment(paymentId, { amountInr, notes } = {}) {
  return client().payments.refund(paymentId, { ...(amountInr ? { amount: amountInr } : {}), speed: "normal", notes });
}

// Every payment attempt on one Razorpay order (used to double-check orders we never heard back about).
export async function fetchOrderPayments(razorpayOrderId) {
  const res = await client().orders.fetchPayments(razorpayOrderId);
  return res?.items ?? [];
}
