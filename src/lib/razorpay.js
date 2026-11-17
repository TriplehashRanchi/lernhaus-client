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
