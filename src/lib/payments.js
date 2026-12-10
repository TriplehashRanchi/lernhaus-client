import { db } from "@/lib/db";
import { isAcademy } from "@/lib/site";

// Platform payments. Buyers pay the platform's Razorpay account. For every paid order the platform
// keeps a commission and records the rest as the creator's earnings in a ledger. Earnings become
// withdrawable after a hold period (time for refunds and disputes). All money is integer paise.

function number(value, fallback, { min, max }) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

// Percent of each sale the platform keeps. Settable with PLATFORM_COMMISSION_PERCENT.
// An academy is paid straight into its own gateway, so the platform keeps nothing there.
export const commissionPercent = () => (isAcademy() ? 0 : number(process.env.PLATFORM_COMMISSION_PERCENT, 5, { min: 0, max: 90 }));
// Days before a sale's earnings can be withdrawn. Settable with PAYOUT_HOLD_DAYS.
export const holdDays = () => number(process.env.PAYOUT_HOLD_DAYS, 7, { min: 0, max: 90 });
// The smallest payout a creator can request, in paise. Settable with MIN_PAYOUT_INR (rupees).
export const minPayoutPaise = () => Math.round(number(process.env.MIN_PAYOUT_INR, 500, { min: 1, max: 100000 }) * 100);

// Splits a sale into the platform commission and the creator's share. They always add up.
export function splitAmount(amountInr, percent = commissionPercent()) {
  const commissionInr = Math.round((amountInr * percent) / 100);
  return { commissionInr, creatorShareInr: amountInr - commissionInr };
}

// When earnings from a sale made at `paidAt` can be withdrawn.
export function availableAtFor(paidAt, days = holdDays()) {
  return new Date(new Date(paidAt).getTime() + days * 24 * 60 * 60 * 1000);
}

// Where a creator stands.
//   available: can be requested now (earnings past the hold, minus refunds and payouts)
//   pending:   earned but still inside the hold period
//   inReview:  requested payouts an admin has not paid yet
//   paidOut:   money already sent
// `available` can go below zero when a refund lands after the creator was paid; it is then
// recovered from later earnings.
export async function creatorBalance(creatorId, now = new Date(), client = db) {
  const [all, ready, inReview, paidOut] = await Promise.all([
    client.ledgerEntry.aggregate({ where: { creatorId }, _sum: { amountInr: true } }),
    client.ledgerEntry.aggregate({ where: { creatorId, availableAt: { lte: now } }, _sum: { amountInr: true } }),
    client.payout.aggregate({ where: { creatorId, status: "REQUESTED" }, _sum: { amountInr: true } }),
    client.payout.aggregate({ where: { creatorId, status: "PAID" }, _sum: { amountInr: true } }),
  ]);
  const total = all._sum.amountInr ?? 0;
  const available = ready._sum.amountInr ?? 0;
  return { total, available, pending: total - available, inReview: inReview._sum.amountInr ?? 0, paidOut: paidOut._sum.amountInr ?? 0 };
}

// Records the creator's share of a paid order. Safe to call twice: one SALE row per order.
export async function recordSale(tx, { order, creatorId, paidAt = new Date() }) {
  if (!(order.creatorShareInr > 0)) return null;
  return tx.ledgerEntry.upsert({
    where: { orderId_type: { orderId: order.id, type: "SALE" } },
    create: { creatorId, type: "SALE", amountInr: order.creatorShareInr, orderId: order.id, availableAt: availableAtFor(paidAt), note: "Sale" },
    update: {},
  });
}

// Takes the creator's share of a refunded order back. A refund inside the hold period lines up
// with its sale row, so the two cancel out before anything was withdrawable.
export async function recordRefund(tx, { order, creatorId, now = new Date() }) {
  if (!(order.creatorShareInr > 0)) return null;
  const sale = await tx.ledgerEntry.findUnique({ where: { orderId_type: { orderId: order.id, type: "SALE" } } });
  const availableAt = sale && sale.availableAt > now ? sale.availableAt : now;
  return tx.ledgerEntry.upsert({
    where: { orderId_type: { orderId: order.id, type: "REFUND" } },
    create: { creatorId, type: "REFUND", amountInr: -order.creatorShareInr, orderId: order.id, availableAt, note: "Refund" },
    update: {},
  });
}
