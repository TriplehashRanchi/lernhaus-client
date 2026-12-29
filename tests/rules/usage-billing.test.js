import { describe, expect, it } from "vitest";
import { DEFAULT_USAGE_PRICING, computeBill, customerBill, estimateBandwidthGb, pricingFor } from "@/lib/usage-pricing";
import { checkBrand } from "@/lib/brand-check";
import { brandFor } from "@/lib/customers";
import { site } from "@/lib/site";

const rates = { usdToInr: 100, storageUsdPerGb: 0.01, bandwidthUsdPerGb: 0.03, platformFeeInr: 500, platformFeeAfterMinutes: 100, platformFeePerMinuteInr: 1, marginSlabs: [{ upToInr: Infinity, percent: 10 }], streamMbps: 2.5 };

describe("video usage bill", () => {
  it("adds Bunny's cost, our service charge and the fixed fee, in paise", () => {
    // 10 GB stored = Rs 10, 100 GB streamed = Rs 300, so Bunny costs Rs 310; 10% of that is Rs 31; fee Rs 500.
    const bill = computeBill({ storageBytes: 10e9, bandwidthGb: 100, watchSeconds: 320_000 }, rates);
    expect(bill.storage).toBe(1000);
    expect(bill.bandwidth).toBe(30000);
    expect(bill.bunny).toBe(31000);
    expect(bill.markup).toBe(3100);
    expect(bill.ourFee).toBe(3100 + 50000);
    expect(bill.total).toBe(31000 + 3100 + 50000);
  });

  it("charges nothing when nothing is used, and builds the platform fee up from 100 minutes", () => {
    expect(computeBill({}, rates).total).toBe(0);
    const fee = (minutes) => computeBill({ watchSeconds: minutes * 60 }, rates).platformFee;
    expect([0, 100, 101, 200, 600, 5000].map(fee)).toEqual([0, 0, 100, 10000, 50000, 50000]);
  });

  it("takes the platform fee only from credit that is left", () => {
    // Video costs Rs 341; the built-up fee is Rs 500.
    const bill = (credit) => computeBill({ storageBytes: 10e9, bandwidthGb: 100, watchSeconds: 320_000 }, rates, credit);
    expect(bill(0).platformFee).toBe(0);
    expect(bill(34100).platformFee).toBe(0);
    expect(bill(44100).platformFee).toBe(10000);
    expect(bill(500000).platformFee).toBe(50000);
  });

  it("the creator's watching line is 0 until someone watches, even with videos stored", () => {
    expect(customerBill(computeBill({ storageBytes: 7.77e9 }, rates)).watching).toBe(0);
  });

  it("a customer's own rates replace the defaults and the rest stay", () => {
    const p = pricingFor({ platformFeeInr: 1 });
    expect(p.platformFeeInr).toBe(1);
    expect(p.usdToInr).toBeGreaterThan(0);
  });

  it("estimates streamed data from time watched", () => {
    // 3200 seconds at 2.5 Mbps is 1 GB.
    expect(estimateBandwidthGb(3200, 2.5)).toBeCloseTo(1, 5);
  });

  it("the creator's lines add up to the same total, without our fee as an amount", () => {
    const bill = computeBill({ storageBytes: 10e9, bandwidthGb: 100, watchSeconds: 320_000 }, rates);
    const shown = customerBill(bill);
    expect(shown).toEqual({ storage: 1100, watching: 30000 + 3000 + 50000, email: 0, total: bill.total });
    expect(shown.storage + shown.watching).toBe(bill.total);
  });

  it("our rates never reach browsers through the site or a customer's brand", () => {
    expect(site.usage).toBeUndefined();
    expect(() => checkBrand({ ...brandFor("astrohealer"), usage: { platformFeeInr: 1 } })).toThrow(/usage rates/);
  });

  it("by default the margin is 40% to Rs 1,000 of cost, 30% to Rs 5,000 and 20% above", () => {
    const perGb = DEFAULT_USAGE_PRICING.bandwidthUsdPerGb * DEFAULT_USAGE_PRICING.usdToInr;
    const bill = (costInr) => computeBill({ bandwidthGb: costInr / perGb, watchSeconds: 1e6 });
    const table = [0, 300, 1000, 5000, 20000].map((c) => [bill(c).total / 100, bill(c).ourFee / 100]);
    expect(table).toEqual([[0, 0], [420, 120], [1400, 400], [6600, 1600], [24600, 4600]]);
    expect(bill(5000).platformFee).toBe(0);
  });

  it("the storage line does not move when students watch more", () => {
    const line = (bandwidthGb) => customerBill(computeBill({ storageBytes: 500e9, bandwidthGb })).storage;
    expect(line(5000)).toBe(line(0));
  });

  it("bills email on its own line with the same slabs, without moving the video lines", () => {
    // 10,000 emails at EUR 0.001 and Rs 105 cost Rs 1,050: margin Rs 400 on the first 1,000 + Rs 15 on the rest.
    const usage = { storageBytes: 10e9, bandwidthGb: 100 };
    const bill = computeBill({ ...usage, emails: 10_000 });
    expect(bill).toMatchObject({ email: 105000, emailMarkup: 41500 });
    const before = customerBill(computeBill(usage));
    expect(customerBill(bill)).toEqual({ ...before, email: 146500, total: before.total + 146500 });
    expect(computeBill({ ...usage, emails: null }).email).toBe(0);
  });
});
