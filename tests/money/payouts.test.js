import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { creatorBalance } from "@/lib/payments";
import { requestPayout } from "@/app/dashboard/earnings/actions";
import { markPayoutPaid, rejectPayout } from "@/app/admin/actions";
import { requireCreator } from "@/lib/auth";
import { resetDb, makeCreator, days } from "../helpers/factory.js";

// The signed-in creator and admin are set by the test; page refreshes are ignored.
// The module and owner guards ask the same "who is signed in" as requireCreator, so they follow its mock.
vi.mock("@/lib/auth", () => {
  const requireCreator = vi.fn();
  return { requireCreator, requireModule: vi.fn((_key, path) => requireCreator(path)), requireOwner: vi.fn((path) => requireCreator(path)) };
});
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(async () => ({ id: "admin" })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(resetDb);
afterAll(() => db.$disconnect());

// A creator with verified bank details and `amounts` (paise) of earnings, each already past the hold.
async function creatorWithEarnings(amounts, { verified = true } = {}) {
  const who = await makeCreator();
  await db.payoutAccount.create({
    data: {
      creatorId: who.creator.id,
      legalName: "Test Creator",
      panEnc: encrypt("ABCDE1234F"),
      panLast4: "234F",
      accountEnc: encrypt("123456789012"),
      accountLast4: "9012",
      ifsc: "HDFC0000001",
      status: verified ? "VERIFIED" : "PENDING",
    },
  });
  for (const amountInr of amounts) {
    await db.ledgerEntry.create({ data: { creatorId: who.creator.id, type: "ADJUSTMENT", amountInr, availableAt: new Date(Date.now() - days(1)) } });
  }
  vi.mocked(requireCreator).mockResolvedValue(who);
  return who;
}

describe("requesting a payout", () => {
  it("reserves everything available and moves it to 'in review'", async () => {
    const { creator } = await creatorWithEarnings([142_405, 50_000]);

    const result = await requestPayout();

    expect(result).toEqual({ ok: true, amountInr: 192_405 });
    const balance = await creatorBalance(creator.id);
    expect(balance).toMatchObject({ available: 0, inReview: 192_405 });
  });

  it("refuses when less than ₹500 is available", async () => {
    await creatorWithEarnings([49_900]);
    const result = await requestPayout();
    expect(result.error).toMatch(/smallest payout is ₹500/);
    expect(await db.payout.count()).toBe(0);
  });

  it("refuses until the payout details are verified", async () => {
    await creatorWithEarnings([100_000], { verified: false });
    const result = await requestPayout();
    expect(result.error).toMatch(/verified/);
    expect(await db.payout.count()).toBe(0);
  });

  it("cannot be paid twice when two requests arrive at the same moment", async () => {
    const { creator } = await creatorWithEarnings([100_000]);

    const results = await Promise.all([requestPayout(), requestPayout(), requestPayout()]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.payout.count()).toBe(1);
    const balance = await creatorBalance(creator.id);
    expect(balance.available).toBe(0);
  });

  it("does not include earnings still inside the 7-day hold", async () => {
    const { creator } = await creatorWithEarnings([100_000]);
    await db.ledgerEntry.create({ data: { creatorId: creator.id, type: "SALE", amountInr: 80_000, availableAt: new Date(Date.now() + days(3)) } });

    const result = await requestPayout();

    expect(result.amountInr).toBe(100_000);
    expect((await creatorBalance(creator.id)).pending).toBe(80_000);
  });
});

describe("the admin handling a payout", () => {
  it("marks it paid with the transfer reference", async () => {
    const { creator } = await creatorWithEarnings([100_000]);
    await requestPayout();
    const payout = await db.payout.findFirst();

    expect(await markPayoutPaid(payout.id, "UTR12345")).toEqual({ ok: true });
    expect((await db.payout.findUnique({ where: { id: payout.id } })).status).toBe("PAID");
    expect(await creatorBalance(creator.id)).toMatchObject({ available: 0, inReview: 0, paidOut: 100_000 });
    // A second click does nothing.
    expect((await markPayoutPaid(payout.id, "UTR12345")).error).toMatch(/already handled/);
  });

  it("returns the amount to the creator when rejected", async () => {
    const { creator } = await creatorWithEarnings([100_000]);
    await requestPayout();
    const payout = await db.payout.findFirst();

    expect(await rejectPayout(payout.id, "Wrong IFSC")).toEqual({ ok: true });
    expect(await creatorBalance(creator.id)).toMatchObject({ available: 100_000, inReview: 0 });
    // Rejecting again (or paying after a rejection) changes nothing.
    expect((await rejectPayout(payout.id, "Again")).error).toMatch(/already handled/);
    expect((await markPayoutPaid(payout.id, "UTR12345")).error).toMatch(/already handled/);
    expect((await creatorBalance(creator.id)).available).toBe(100_000);
  });
});
