import { db } from "@/lib/db";

// The owner's real money figures. The demo school's orders and payouts (seeded, or paid with
// Razorpay test keys) are never counted here: every query is limited to non-demo creators.
const realOrders = { offer: { creator: { isDemo: false } } };
const realCreator = { creator: { isDemo: false } };

export async function adminTotals() {
  const [sales, commission, owed, paidOut, waitingPayouts, waitingDetails, refunded] = await Promise.all([
    db.order.aggregate({ where: { status: "PAID", amountInr: { gt: 0 }, ...realOrders }, _sum: { amountInr: true }, _count: true }),
    db.order.aggregate({ where: { status: "PAID", ...realOrders }, _sum: { commissionInr: true } }),
    // The ledger holds what we owe creators: sales minus refunds minus payouts.
    db.ledgerEntry.aggregate({ where: realCreator, _sum: { amountInr: true } }),
    db.payout.aggregate({ where: { status: "PAID", ...realCreator }, _sum: { amountInr: true } }),
    db.payout.aggregate({ where: { status: "REQUESTED", ...realCreator }, _sum: { amountInr: true }, _count: true }),
    db.payoutAccount.count({ where: { status: "PENDING", ...realCreator } }),
    db.order.aggregate({ where: { status: "REFUNDED", ...realOrders }, _sum: { amountInr: true }, _count: true }),
  ]);
  return { sales, commission, owed, paidOut, waitingPayouts, waitingDetails, refunded };
}

// What the admin menu badges show: payout requests and payout details waiting for the owner.
export async function waitingCounts() {
  const [payouts, details] = await Promise.all([
    db.payout.count({ where: { status: "REQUESTED", ...realCreator } }),
    db.payoutAccount.count({ where: { status: "PENDING", ...realCreator } }),
  ]);
  return { payouts, details };
}
