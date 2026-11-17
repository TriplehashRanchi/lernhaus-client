import Razorpay from "razorpay";
import { decrypt } from "@/lib/crypto";

// Each creator connects their own Razorpay account, so a client is built per request from
// that creator's keys. The secrets are stored encrypted (src/lib/crypto.js) and only ever
// decrypted here, on the server.

export const KEY_ID_PATTERN = /^rzp_(test|live)_[A-Za-z0-9]{6,40}$/;

export function keyMode(keyId) {
  return String(keyId).startsWith("rzp_live_") ? "live" : "test";
}

export function razorpayClient(keyId, keySecret) {
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

// A client for a creator row that has stored keys, or null when they have not connected.
export function clientForCreator(creator) {
  if (!creator?.razorpayKeyId || !creator?.razorpayKeySecret) return null;
  return razorpayClient(creator.razorpayKeyId, decrypt(creator.razorpayKeySecret));
}

// Makes one harmless read-only call (list one order) to prove the key pair works.
export async function verifyRazorpayKeys(keyId, keySecret) {
  try {
    await razorpayClient(keyId, keySecret).orders.all({ count: 1 });
    return { ok: true };
  } catch (e) {
    const status = e?.statusCode ?? e?.status;
    if (status === 401 || status === 400 || status === 403) {
      return { ok: false, error: "Razorpay did not accept these keys. Check the Key ID and Key Secret and try again." };
    }
    console.error("verifyRazorpayKeys failed", e?.error ?? e?.message ?? e);
    return { ok: false, error: "Could not reach Razorpay right now. Please try again in a moment." };
  }
}

// ---------------------------------------------------------------- signatures

import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqualHex(expected, given) {
  const a = Buffer.from(String(expected), "utf8");
  const b = Buffer.from(String(given ?? ""), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

// What the browser hands back after a payment: HMAC-SHA256 of "order_id|payment_id" with the
// creator's Key Secret. A valid signature proves Razorpay confirmed that payment.
export function verifyPaymentSignature({ orderId, paymentId, signature, keySecret }) {
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

// Webhook calls are signed with the webhook secret over the raw request body.
export function verifyWebhookSignature(rawBody, signature, webhookSecret) {
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

// Creates the Razorpay order for a checkout, on the creator's own account. The amount always
// comes from our database, never from the browser.
export async function createRazorpayOrder(creator, { amountInr, receipt, notes }) {
  const client = clientForCreator(creator);
  if (!client) throw new Error("Razorpay is not connected for this creator");
  return client.orders.create({ amount: amountInr, currency: "INR", receipt, payment_capture: 1, notes });
}
