import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { adminTotals, waitingCounts } from "@/lib/admin-stats";
import { resetDb, makeCreator, makeOffer, days } from "../helpers/factory.js";

beforeEach(resetDb);
afterAll(() => db.$disconnect());

// A creator with one PAID order of ₹1,000 (and its SALE ledger entry), one REQUESTED payout
// and one PENDING payout account.
async function creatorWithActivity({ isDemo }) {
  const { creator } = await makeCreator();
  if (isDemo) await db.creator.update({ where: { id: creator.id }, data: { isDemo: true } });
  const { offer } = await makeOffer(creator);
  const order = await db.order.create({
    data: {
      offerId: offer.id,
      buyerName: "Buyer",
      buyerEmail: `buyer-${creator.id}@example.test`,
      buyerPhone: "9876543210",
      amountInr: 100_000,
      commissionInr: 10_000,
      creatorShareInr: 90_000,
      status: "PAID",
      testMode: isDemo,
      paidAt: new Date(),
    },
  });
  await db.ledgerEntry.create({ data: { creatorId: creator.id, orderId: order.id, type: "SALE", amountInr: 90_000, availableAt: new Date(Date.now() - days(1)) } });
  await db.payout.create({ data: { creatorId: creator.id, amountInr: 50_000, status: "REQUESTED", destination: "HDFC ****9012" } });
  await db.payoutAccount.create({
    data: { creatorId: creator.id, legalName: "Test Creator", panEnc: "x", panLast4: "234F", accountEnc: "x", accountLast4: "9012", ifsc: "HDFC0000001", status: "PENDING" },
  });
  return creator;
}

describe("admin money figures", () => {
  it("leave the demo school out of every figure", async () => {
    await creatorWithActivity({ isDemo: false });
    await creatorWithActivity({ isDemo: true });

    const t = await adminTotals();

    expect(t.sales._sum.amountInr).toBe(100_000);
    expect(t.sales._count).toBe(1);
    expect(t.commission._sum.commissionInr).toBe(10_000);
    expect(t.owed._sum.amountInr).toBe(90_000);
    expect(t.paidOut._sum.amountInr).toBeNull();
    expect(t.waitingPayouts._count).toBe(1);
    expect(t.waitingPayouts._sum.amountInr).toBe(50_000);
    expect(t.waitingDetails).toBe(1);
    expect(t.refunded._count).toBe(0);
  });

  it("leave refunds and paid-out money of the demo school out too", async () => {
    const demo = await creatorWithActivity({ isDemo: true });
    const { offer } = await makeOffer(demo);
    await db.order.create({
      data: { offerId: offer.id, buyerName: "B", buyerEmail: "r@example.test", buyerPhone: "9876543210", amountInr: 5_000, status: "REFUNDED", testMode: true },
    });
    await db.payout.create({ data: { creatorId: demo.id, amountInr: 1_000, status: "PAID", destination: "x" } });

    const t = await adminTotals();
    expect(t.refunded._count).toBe(0);
    expect(t.paidOut._sum.amountInr).toBeNull();
  });

  it("count only real work for the menu badges", async () => {
    await creatorWithActivity({ isDemo: false });
    await creatorWithActivity({ isDemo: true });
    expect(await waitingCounts()).toEqual({ payouts: 1, details: 1 });
  });
});
