"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { resetDemo } from "@/lib/demo/reset";
import { refundOrder } from "@/lib/fulfil";
import { orderMode, refundRazorpayPayment } from "@/lib/razorpay";

// Every action here starts with requireAdmin(): the page being hidden is not the protection, this
// check on the server is.

const note = (v) => String(v ?? "").trim().slice(0, 300);

function refresh() {
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard", "layout");
}

// ------------------------------------------------------------- payout details

// The demo school's details are never verified, so its sample earnings can never be paid out.
const DEMO_NOT_PAID = "The demo school is never paid out.";

export async function verifyPayoutAccount(creatorId) {
  await requireAdmin();
  const id = String(creatorId ?? "");
  if (await db.creator.count({ where: { id, isDemo: true } })) return { error: DEMO_NOT_PAID };
  const done = await db.payoutAccount.updateMany({
    where: { creatorId: id, status: { not: "VERIFIED" }, creator: { isDemo: false } },
    data: { status: "VERIFIED", statusNote: null, verifiedAt: new Date() },
  });
  if (done.count === 0) return { error: "Nothing to verify. It may already be verified or changed." };
  refresh();
  return { ok: true };
}

export async function rejectPayoutAccount(creatorId, reason) {
  await requireAdmin();
  const text = note(reason);
  if (text.length < 3) return { error: "Tell the creator what to fix." };
  const done = await db.payoutAccount.updateMany({
    where: { creatorId: String(creatorId ?? "") },
    data: { status: "REJECTED", statusNote: text, verifiedAt: null },
  });
  if (done.count === 0) return { error: "Payout details not found." };
  refresh();
  return { ok: true };
}

// ------------------------------------------------------------------- payouts

// The money has been sent by bank transfer or UPI; record its reference.
export async function markPayoutPaid(payoutId, reference) {
  await requireAdmin();
  const ref = String(reference ?? "").trim();
  if (ref.length < 4 || ref.length > 60) return { error: "Enter the bank transfer reference (4 to 60 characters)." };
  const id = String(payoutId ?? "");
  if (await db.payout.count({ where: { id, creator: { isDemo: true } } })) return { error: DEMO_NOT_PAID };
  const now = new Date();
  const done = await db.payout.updateMany({
    where: { id, status: "REQUESTED", creator: { isDemo: false } },
    data: { status: "PAID", reference: ref, paidAt: now, decidedAt: now },
  });
  if (done.count === 0) return { error: "This payout was already handled." };
  refresh();
  return { ok: true };
}

// Not sent. The reserved amount goes back to the creator's available balance.
export async function rejectPayout(payoutId, reason) {
  await requireAdmin();
  const text = note(reason);
  if (text.length < 3) return { error: "Tell the creator why it was rejected." };
  const result = await db.$transaction(async (tx) => {
    const payout = await tx.payout.findUnique({ where: { id: String(payoutId ?? "") } });
    if (!payout) return { error: "Payout not found." };
    const switched = await tx.payout.updateMany({
      where: { id: payout.id, status: "REQUESTED" },
      data: { status: "REJECTED", note: text, decidedAt: new Date() },
    });
    if (switched.count === 0) return { error: "This payout was already handled." };
    await tx.ledgerEntry.create({
      data: { creatorId: payout.creatorId, type: "PAYOUT_REVERSAL", amountInr: payout.amountInr, payoutId: payout.id, availableAt: new Date(), note: "Payout rejected" },
    });
    return { ok: true };
  });
  if (result.ok) refresh();
  return result;
}

// -------------------------------------------------------------------- refunds

// Refunds a paid order in full through Razorpay, then updates our records straight away: the order
// becomes Refunded, the buyer loses the access that order gave, and the creator's share is taken
// back. Razorpay's refund.processed webhook arrives later and finds nothing left to do.
export async function refundPaidOrder(orderId) {
  await requireAdmin();
  const order = await db.order.findUnique({ where: { id: String(orderId ?? "") } });
  if (!order) return { error: "Order not found." };
  if (order.status !== "PAID" || order.amountInr <= 0 || !order.razorpayPaymentId) return { error: "Only a paid order can be refunded." };
  try {
    await refundRazorpayPayment(order.razorpayPaymentId, { notes: { orderId: order.id, reason: "Refund by platform admin" }, mode: orderMode(order) });
  } catch (e) {
    const code = e?.error?.description ?? e?.message ?? "";
    console.error("refund failed", code);
    // "already refunded" means Razorpay has done it; carry on and update our side.
    if (!/refund/i.test(String(code)) || !/already|fully/i.test(String(code))) {
      return { error: `Razorpay could not refund this payment${code ? `: ${code}` : "."}` };
    }
  }
  await refundOrder({ paymentId: order.razorpayPaymentId });
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------- demo school

// Empties the shared demo school and builds it again (the same reset the nightly cron runs). It can take
// several seconds. If it stops half way, running it again finishes the job.
export async function resetDemoAction() {
  await requireAdmin();
  try {
    const counts = await resetDemo();
    revalidatePath("/admin");
    return { ok: true, ...counts };
  } catch (e) {
    console.error("demo reset failed", e);
    // A second press while a reset is running (or the nightly one): say so, instead of "try again".
    if (e?.message === "A demo reset is already running") return { error: e.message };
    // A mistake in content.js: show it, so the owner can fix the file (the old school is left as it was).
    if (String(e?.message).startsWith("content.js:")) return { error: e.message };
    return { error: "The demo school could not be reset. Please try again." };
  }
}
