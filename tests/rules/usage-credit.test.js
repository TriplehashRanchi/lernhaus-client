import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { creditSummary } from "@/lib/usage-credit";
import { makeCreator, resetDb } from "../helpers/factory";

const rates = { usdToInr: 100, storageUsdPerGb: 0.01, bandwidthUsdPerGb: 0.03, marginSlabs: [{ upToInr: Infinity, percent: 10 }], platformFeeInr: 500, platformFeeAfterMinutes: 100, platformFeePerMinuteInr: 1 };
// Video costs Rs 341 (Rs 310 + 10%) and enough is watched for the whole fee.
const usage = { storageBytes: 10e9, bandwidthGb: 100, watchSeconds: 320_000 };
const pay = (creatorId, amountInr) =>
  db.usageCredit.create({ data: { creatorId, amountInr, status: "PAID", paidAt: new Date(), paymentLinkId: crypto.randomUUID(), shortUrl: "x" } });

describe("video credit and the platform fee", () => {
  let creator;
  beforeEach(async () => {
    await resetDb();
    ({ creator } = await makeCreator());
  });

  it("a creator with no credit is charged for video only", async () => {
    const s = await creditSummary(creator, usage, rates);
    expect(s.bill.platformFee).toBe(0);
    expect(s.balanceInr).toBe(-34100);
  });

  it("the fee never takes the balance below zero", async () => {
    await pay(creator.id, 40000);
    const s = await creditSummary(creator, usage, rates);
    expect(s.bill.platformFee).toBe(5900);
    expect(s.balanceInr).toBe(0);
  });

  it("earlier months count, and opening the page twice charges once", async () => {
    await pay(creator.id, 500000);
    await db.usageMonth.create({ data: { creatorId: creator.id, month: new Date(Date.UTC(2026, 0, 1)), totalInr: 100000 } });
    await creditSummary(creator, usage, rates);
    const s = await creditSummary(creator, usage, rates);
    expect(s.bill.platformFee).toBe(50000);
    expect(s.balanceInr).toBe(500000 - 100000 - 84100);
  });
});
