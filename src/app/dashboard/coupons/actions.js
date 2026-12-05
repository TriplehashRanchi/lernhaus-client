"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { couponCodeSchema } from "@/lib/coupons";
import { fromIstInput } from "@/lib/drip";

const PATH = "/dashboard/coupons";

function whole(value, { min, max }) {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;
  const n = parseInt(raw, 10);
  return n >= min && n <= max ? n : null;
}

// Creates a coupon for the signed-in creator.
//   values: { code, type: "PERCENT"|"FLAT", percent, amount (rupees), allOffers, offerIds[],
//             maxUses (blank = no limit), startsAt and expiresAt ("YYYY-MM-DDTHH:mm" IST; blank start =
//             works straight away, blank end = never expires) }
export async function createCoupon(values) {
  const { creator } = await requireModule("coupons", PATH);
  const fieldErrors = {};

  const code = couponCodeSchema.safeParse(values?.code ?? "");
  if (!code.success) fieldErrors.code = code.error.issues[0].message;

  const type = values?.type === "FLAT" ? "FLAT" : "PERCENT";
  let percentOff = null;
  let amountOffInr = null;
  if (type === "PERCENT") {
    percentOff = whole(values?.percent, { min: 1, max: 100 });
    if (percentOff == null) fieldErrors.value = "Enter a whole percent from 1 to 100";
  } else {
    const rupees = whole(values?.amount, { min: 1, max: 100000 });
    if (rupees == null) fieldErrors.value = "Enter a whole amount from ₹1 to ₹1,00,000";
    else amountOffInr = rupees * 100;
  }

  const allOffers = values?.allOffers !== false;
  let offerIds = [];
  if (!allOffers) {
    const wanted = Array.isArray(values?.offerIds) ? values.offerIds.map(String) : [];
    const mine = await db.offer.findMany({
      where: { id: { in: wanted }, creatorId: creator.id, status: { not: "ARCHIVED" } },
      select: { id: true },
    });
    offerIds = mine.map((o) => o.id);
    if (offerIds.length === 0) fieldErrors.offers = "Choose at least one offer";
  }

  let maxUses = null;
  if (String(values?.maxUses ?? "").trim() !== "") {
    maxUses = whole(values.maxUses, { min: 1, max: 1000000 });
    if (maxUses == null) fieldErrors.maxUses = "Enter a whole number from 1, or leave it empty for no limit";
  }

  const start = fromIstInput(values?.startsAt);
  if (start.error) fieldErrors.startsAt = start.error;
  const expiry = fromIstInput(values?.expiresAt);
  if (expiry.error) fieldErrors.expiresAt = expiry.error;
  else if (expiry.value && expiry.value <= new Date()) fieldErrors.expiresAt = "Choose an end date and time in the future";
  else if (expiry.value && start.value && expiry.value <= start.value) fieldErrors.expiresAt = "The end must be after the start";

  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  try {
    await db.coupon.create({
      data: {
        creatorId: creator.id,
        code: code.data,
        type,
        percentOff,
        amountOffInr,
        allOffers,
        maxUses,
        startsAt: start.value ?? null,
        expiresAt: expiry.value,
        offers: allOffers ? undefined : { create: offerIds.map((offerId) => ({ offerId })) },
      },
    });
  } catch (error) {
    if (error?.code === "P2002") return { error: "Please fix the highlighted fields.", fieldErrors: { code: "You already have a coupon with this code" } };
    throw error;
  }
  revalidatePath(PATH);
  return { ok: true };
}

// Pauses or resumes a coupon. A paused coupon is refused at checkout.
export async function setCouponActive(couponId, active) {
  const { creator } = await requireModule("coupons", PATH);
  const done = await db.coupon.updateMany({ where: { id: String(couponId ?? ""), creatorId: creator.id }, data: { active: Boolean(active) } });
  if (done.count === 0) return { error: "This coupon no longer exists." };
  revalidatePath(PATH);
  return { ok: true };
}

// Deletes a coupon nobody has used. A used coupon stays (orders point at it), so it is paused instead.
export async function deleteCoupon(couponId) {
  const { creator } = await requireModule("coupons", PATH);
  const coupon = await db.coupon.findFirst({ where: { id: String(couponId ?? ""), creatorId: creator.id }, select: { id: true, usedCount: true } });
  if (!coupon) return { error: "This coupon no longer exists." };
  if (coupon.usedCount > 0) return { error: "This coupon has been used, so it cannot be deleted. Pause it instead." };
  await db.coupon.delete({ where: { id: coupon.id } });
  revalidatePath(PATH);
  return { ok: true };
}
