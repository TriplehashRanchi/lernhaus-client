import { z } from "zod";
import { db } from "@/lib/db";
import { formatInr } from "@/lib/money";

// Coupon rules. A coupon belongs to one creator and works only on that creator's paid offers.
// The price is always worked out here on the server from the database; whatever the browser
// shows is only a preview.

// Razorpay cannot take less than ₹1, so a discounted price is either ₹0 (free) or at least ₹1.
export const MIN_CHARGE_INR = 100;

export const couponCodeSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(
    z
      .string()
      .min(3, "Use at least 3 characters")
      .max(20, "Use 20 characters or fewer")
      .regex(/^[A-Z0-9_-]+$/, "Use letters, numbers, - or _ only")
  );

export const normalizeCode = (code) => String(code ?? "").trim().toUpperCase();

// What a coupon takes off this price, and what is left to pay. Pure, so it is easy to test.
export function priceWithCoupon(priceInr, coupon) {
  let discount = 0;
  if (coupon.type === "PERCENT") discount = Math.round((priceInr * Math.min(Math.max(coupon.percentOff ?? 0, 0), 100)) / 100);
  else if (coupon.type === "FLAT") discount = Math.min(Math.max(coupon.amountOffInr ?? 0, 0), priceInr);
  let finalInr = priceInr - discount;
  if (finalInr > 0 && finalInr < MIN_CHARGE_INR) finalInr = Math.min(MIN_CHARGE_INR, priceInr);
  return { discountInr: priceInr - finalInr, finalInr };
}

// How a coupon is described to people: "20% off" or "₹500 off".
export function couponLabel(coupon) {
  return coupon.type === "PERCENT" ? `${coupon.percentOff}% off` : `${formatInr(coupon.amountOffInr)} off`;
}

// Why a coupon cannot be used right now, or null when it can. Expects the coupon with its
// `offers` (offerId list) loaded.
export function couponProblem(coupon, offer, now = new Date()) {
  if (!coupon || coupon.creatorId !== offer.creatorId) return "This coupon code is not valid.";
  if (!coupon.active) return "This coupon is no longer active.";
  if (coupon.startsAt && coupon.startsAt > now) return "This coupon is not active yet.";
  if (coupon.expiresAt && coupon.expiresAt <= now) return "This coupon has expired.";
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return "This coupon has been fully used.";
  if (!coupon.allOffers && !coupon.offers.some((o) => o.offerId === offer.id)) return "This coupon does not apply to this offer.";
  if (offer.type === "FREE" || offer.priceInr <= 0) return "This offer is already free.";
  return null;
}

// Looks up a code for an offer. Returns { coupon, discountInr, finalInr } or { error }.
export async function applyCoupon(offer, rawCode, now = new Date()) {
  const code = normalizeCode(rawCode);
  if (!code) return { error: "Enter a coupon code." };
  const coupon = await db.coupon.findUnique({
    where: { creatorId_code: { creatorId: offer.creatorId, code } },
    include: { offers: { select: { offerId: true } } },
  });
  const problem = couponProblem(coupon, offer, now);
  if (problem) return { error: problem };
  return { coupon, ...priceWithCoupon(offer.priceInr, coupon) };
}

// Counts one completed purchase against the coupon. Called inside the transaction that marks the
// order paid, so it happens exactly once per order.
export async function countCouponUse(tx, couponId) {
  if (!couponId) return;
  await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
}
