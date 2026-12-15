// What a customer pays for video: what Bunny charges us for their storage and watching, plus our own fee.
// Pure arithmetic, no network, so the numbers on the Usage page are easy to check and to test.
//
// The rates below are placeholders to be set to the real ones. A customer can have its own in
// customers/<id>/brand.js as `usage: { ... }`; whatever it leaves out comes from here.
export const DEFAULT_USAGE_PRICING = {
  // Bunny's price list (USD) and today's dollar rate, to turn our cost into rupees.
  usdToInr: 90,
  storageUsdPerGb: 0.01, // per GB stored, per month (one region)
  bandwidthUsdPerGb: 0.03, // per GB watched (Asia is Bunny's dearest region)
  // Our side of the bill.
  platformFeeInr: 499, // fixed, per month
  markupPercent: 20, // on top of Bunny's cost
  // Bunny does not report bandwidth per library, so it is estimated from minutes watched at this
  // average video bitrate (Mbps). 2.5 is about 720p.
  streamMbps: 2.5,
};

export const pricingFor = (custom) => ({ ...DEFAULT_USAGE_PRICING, ...(custom ?? {}) });

const GB = 1_000_000_000;
const toPaise = (rupees) => Math.round(rupees * 100);

// Gigabytes watched, from seconds watched at the average bitrate.
export function estimateBandwidthGb(watchSeconds, streamMbps) {
  return (watchSeconds * streamMbps * 1_000_000) / 8 / GB;
}

// usage: { storageBytes, bandwidthGb }. Returns every line of the bill in paise, so it is added up exactly.
export function computeBill({ storageBytes = 0, bandwidthGb = 0 }, pricing) {
  const p = pricingFor(pricing);
  const storageGb = storageBytes / GB;
  const storageInr = storageGb * p.storageUsdPerGb * p.usdToInr;
  const bandwidthInr = bandwidthGb * p.bandwidthUsdPerGb * p.usdToInr;
  const bunny = toPaise(storageInr) + toPaise(bandwidthInr);
  const markup = Math.round((bunny * p.markupPercent) / 100);
  const platformFee = toPaise(p.platformFeeInr);
  return {
    storageGb,
    bandwidthGb,
    storage: toPaise(storageInr),
    bandwidth: toPaise(bandwidthInr),
    bunny,
    markup,
    platformFee,
    ourFee: markup + platformFee,
    total: bunny + markup + platformFee,
  };
}
