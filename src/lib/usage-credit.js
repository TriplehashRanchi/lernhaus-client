import { db } from "@/lib/db";
import { fetchPaymentLink } from "@/lib/razorpay";
import { computeBill } from "@/lib/usage-pricing";

// Prepaid video credit. A creator pays a Razorpay payment link; the paid amount is their credit, and the
// Usage page spends it down as their videos are stored and watched.
//   balance = credit paid  -  what their video use has come to (every month so far)

export const modeOf = (creator) => (creator.isDemo ? "test" : "live");

// A payment link was paid. Safe to call twice (the webhook and the page both do): only the first call counts.
export async function markCreditPaid({ paymentLinkId, paymentId, amountInr }) {
  const credit = await db.usageCredit.findUnique({ where: { paymentLinkId } });
  if (!credit) return { found: false, claimed: false };
  if (amountInr != null && Number(amountInr) !== credit.amountInr) {
    console.error("usage credit amount mismatch", { credit: credit.id, expected: credit.amountInr, got: amountInr });
    return { found: true, claimed: false, mismatch: true };
  }
  const { count } = await db.usageCredit.updateMany({
    where: { id: credit.id, status: "PENDING" },
    data: { status: "PAID", paidAt: new Date(), razorpayPaymentId: paymentId ?? null },
  });
  return { found: true, claimed: count === 1, credit };
}

// If the webhook is slow, ask Razorpay directly whether the open link has been paid, so it disappears as soon as
// the person is back on the page.
async function settlePending(creator, pending) {
  if (!pending) return false;
  try {
    const link = await fetchPaymentLink(pending.paymentLinkId, modeOf(creator));
    if (link?.status === "paid") {
      const payment = link.payments?.find((p) => p.status === "captured") ?? link.payments?.[0];
      const res = await markCreditPaid({ paymentLinkId: pending.paymentLinkId, paymentId: payment?.payment_id, amountInr: Number(link.amount_paid) });
      return res.claimed || res.found;
    }
  } catch (e) {
    console.error("Could not check payment link", e?.message ?? e);
  }
  return false;
}

// The payment link still waiting to be paid, or null.
export async function openTopUp(creator) {
  const pending = await db.usageCredit.findFirst({ where: { creatorId: creator.id, status: "PENDING" }, orderBy: { createdAt: "desc" } });
  return (await settlePending(creator, pending)) ? null : pending;
}

const monthStart = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));

// What a creator has paid, what earlier months used, and this month's bill worked out against what is left.
export async function billAgainstCredit(creatorId, usage, pricing) {
  const month = monthStart(new Date());
  const [paid, earlier] = await Promise.all([
    db.usageCredit.aggregate({ where: { creatorId, status: "PAID" }, _sum: { amountInr: true } }),
    db.usageMonth.aggregate({ where: { creatorId, month: { not: month } }, _sum: { totalInr: true } }),
  ]);
  const paidInr = paid._sum.amountInr ?? 0;
  const earlierInr = earlier._sum.totalInr ?? 0;
  return { month, paidInr, earlierInr, bill: computeBill(usage, pricing, paidInr - earlierInr) };
}

// Works out and records this month's bill, then returns it with everything the Usage page shows about the credit.
export async function creditSummary(creator, usage, pricing) {
  // First, so a top-up that was just paid counts below.
  const pending = await openTopUp(creator);

  const { month, paidInr, earlierInr, bill } = await billAgainstCredit(creator.id, usage, pricing);
  await db.usageMonth.upsert({
    where: { creatorId_month: { creatorId: creator.id, month } },
    create: { creatorId: creator.id, month, totalInr: bill.total },
    update: { totalInr: bill.total },
  });

  const history = await db.usageCredit.findMany({ where: { creatorId: creator.id, status: "PAID" }, orderBy: { paidAt: "desc" }, take: 3 });
  const spentInr = earlierInr + bill.total;
  return { bill, paidInr, spentInr, balanceInr: paidInr - spentInr, pending, history };
}
