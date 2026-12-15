import { describe, expect, it } from "vitest";
import { computeBill, estimateBandwidthGb, pricingFor } from "@/lib/usage-pricing";

const rates = { usdToInr: 100, storageUsdPerGb: 0.01, bandwidthUsdPerGb: 0.03, platformFeeInr: 500, markupPercent: 10, streamMbps: 2.5 };

describe("video usage bill", () => {
  it("adds Bunny's cost, our service charge and the fixed fee, in paise", () => {
    // 10 GB stored = Rs 10, 100 GB streamed = Rs 300, so Bunny costs Rs 310; 10% of that is Rs 31; fee Rs 500.
    const bill = computeBill({ storageBytes: 10e9, bandwidthGb: 100 }, rates);
    expect(bill.storage).toBe(1000);
    expect(bill.bandwidth).toBe(30000);
    expect(bill.bunny).toBe(31000);
    expect(bill.markup).toBe(3100);
    expect(bill.ourFee).toBe(3100 + 50000);
    expect(bill.total).toBe(31000 + 3100 + 50000);
  });

  it("charges only the fixed fee when nothing is used", () => {
    expect(computeBill({}, rates).total).toBe(50000);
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
});
