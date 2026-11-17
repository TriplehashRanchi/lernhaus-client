import { createHmac, timingSafeEqual } from "node:crypto";

// The confirmation page shows a buyer's name, email and phone, and a new buyer may not be
// signed in yet (for example when their email already had an account). So right after a
// purchase the page address carries a short-lived signed token that proves "this browser just
// made this purchase". The token expires after an hour; signed-in owners of the order can
// always open the page without it.

const TTL_MS = 60 * 60 * 1000;

function key() {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) throw new Error("ENCRYPTION_KEY must be 32 bytes as 64 hex chars");
  // A key of its own for this purpose, derived from the app's secret.
  return createHmac("sha256", Buffer.from(hex, "hex")).update("receipt-link-v1").digest();
}

const mac = (orderId, exp) => createHmac("sha256", key()).update(`${orderId}.${exp}`).digest("base64url");

export function signReceipt(orderId) {
  const exp = Date.now() + TTL_MS;
  return `${exp}.${mac(orderId, exp)}`;
}

export function verifyReceipt(orderId, token) {
  const [exp, given] = String(token ?? "").split(".");
  if (!exp || !given || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  const a = Buffer.from(mac(orderId, exp));
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Where the buyer lands after a successful purchase.
export function receiptPath({ creatorSlug, offerSlug, orderId }) {
  const params = new URLSearchParams({ order: orderId, t: signReceipt(orderId) });
  return `/c/${creatorSlug}/${offerSlug}/success?${params}`;
}
