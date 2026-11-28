import { db } from "@/lib/db";
import { cleanCode, commissionFor } from "@/lib/affiliate-meta";

// The part of affiliates that checkout and payment use: who a new order belongs to, the commission when it
// is paid for, and taking it back on a refund. (Kept apart from lib/affiliates.js so that payment code
// does not depend on the pages' code.)

// The affiliate to note on an order being started, or null. `code` comes from the buyer's browser.
export async function affiliateForCheckout({ offer, code, buyerEmail, viewerId }) {
  const ref = cleanCode(code);
  if (!offer.affiliatePercent || !ref) return null;
  const affiliate = await db.affiliate.findUnique({
    where: { creatorId_code: { creatorId: offer.creatorId, code: ref } },
    select: { id: true, status: true, user: { select: { id: true, email: true } } },
  });
  if (!affiliate || affiliate.status !== "ACTIVE") return null;
  // Nobody earns from their own purchase.
  if (affiliate.user.id === viewerId || affiliate.user.email.toLowerCase() === String(buyerEmail ?? "").toLowerCase()) return null;
  return affiliate.id;
}

// Called inside the payment transaction, once per order. The rate is the offer's at this moment.
export async function recordAffiliateSale(tx, { order, buyerUserId, paidAt }) {
  if (!order.affiliateId || order.amountInr <= 0) return;
  const [affiliate, offer] = await Promise.all([
    tx.affiliate.findUnique({ where: { id: order.affiliateId }, select: { status: true, userId: true, creatorId: true } }),
    tx.offer.findUnique({ where: { id: order.offerId }, select: { affiliatePercent: true, creatorId: true } }),
  ]);
  if (!affiliate || affiliate.status !== "ACTIVE" || !offer?.affiliatePercent) return;
  if (affiliate.creatorId !== offer.creatorId || affiliate.userId === buyerUserId) return;
  await tx.affiliateSale.createMany({
    data: [
      {
        affiliateId: order.affiliateId,
        orderId: order.id,
        amountInr: order.amountInr,
        percent: offer.affiliatePercent,
        commissionInr: commissionFor(order.amountInr, offer.affiliatePercent),
        createdAt: paidAt,
      },
    ],
    skipDuplicates: true,
  });
}

// A refunded order pays no commission. If it was already paid out, the balance goes below zero and is
// taken from what the affiliate earns next.
export function cancelAffiliateSale(tx, orderId, now = new Date()) {
  return tx.affiliateSale.updateMany({ where: { orderId, cancelledAt: null }, data: { cancelledAt: now } });
}
