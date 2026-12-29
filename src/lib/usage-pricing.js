// What a customer pays for video: what Bunny charges us for their storage and watching, plus our own fee.
// Pure arithmetic, no network, so the numbers on the Usage page are easy to check and to test.
//
// The rates below are placeholders to be set to the real ones. A customer can have its own in
// usage-rates.js; whatever it leaves out comes from here. Internal: never import this file from a client
// component, and show a creator only customerBill(), never the split between Bunny's cost and our fee.
export const DEFAULT_USAGE_PRICING = {
  // Bunny's price list (USD) and today's dollar rate, to turn our cost into rupees.
  usdToInr: 90,
  storageUsdPerGb: 0.01, // per GB stored, per month (one region)
  bandwidthUsdPerGb: 0.03, // per GB watched (Asia is Bunny's dearest region)
  // Plunk's price list (EUR) and today's euro rate. No base fee; emails that fail are not charged.
  eurToInr: 105,
  emailEur: 0.001, // per email sent
  // Our side of the bill.
  // The platform fee builds up with watch time each month: nothing for the first minutes, then so much a
  // minute, up to the full fee.
  platformFeeInr: 0, // the most it comes to in a month; 0 = no platform fee, we earn from the margin only
  platformFeeAfterMinutes: 20,
  platformFeePerMinuteInr: 1,
  // Our margin on top of Bunny's cost for the month, in slabs like income tax: each percent applies only to the
  // part of the cost inside its slab, so the bill never jumps. Rs 5,000 of cost earns 400 + 1,200 = Rs 1,600.
  marginSlabs: [
    { upToInr: 1000, percent: 40 },
    { upToInr: 5000, percent: 30 },
    { upToInr: Infinity, percent: 20 },
  ],
  // Bunny does not report bandwidth per library, so it is estimated from minutes watched at this
  // average video bitrate (Mbps). 2.5 is about 720p.
  streamMbps: 2.5,
  // The prepaid credit a customer adds in one go (rupees). Video is paid up front and spent down.
  topUpInr: 5000,
};

export const pricingFor = (custom) => ({ ...DEFAULT_USAGE_PRICING, ...(custom ?? {}) });

const GB = 1_000_000_000;
const toPaise = (rupees) => Math.round(rupees * 100);

// Gigabytes watched, from seconds watched at the average bitrate.
export function estimateBandwidthGb(watchSeconds, streamMbps) {
  return (watchSeconds * streamMbps * 1_000_000) / 8 / GB;
}

// Our margin on a month's Bunny cost, both in paise.
export function marginOn(costPaise, slabs) {
  let from = 0;
  let margin = 0;
  for (const { upToInr, percent } of slabs) {
    const to = toPaise(upToInr);
    margin += (Math.max(0, Math.min(costPaise, to) - from) * percent) / 100;
    from = to;
  }
  return Math.round(margin);
}

// usage: { storageBytes, bandwidthGb, watchSeconds, emails }. Returns every line of the bill in paise, so it is added
// up exactly. creditInr is the prepaid credit (paise) this month's bill can use: the platform fee only takes
// what is left of it after the video and email costs, so an empty wallet is charged no platform fee.
export function computeBill({ storageBytes = 0, bandwidthGb = 0, watchSeconds = 0, emails = 0 }, pricing, creditInr = Infinity) {
  const p = pricingFor(pricing);
  const storageGb = storageBytes / GB;
  const storageInr = storageGb * p.storageUsdPerGb * p.usdToInr;
  const bandwidthInr = bandwidthGb * p.bandwidthUsdPerGb * p.usdToInr;
  const bunny = toPaise(storageInr) + toPaise(bandwidthInr);
  const markup = marginOn(bunny, p.marginSlabs);
  // Email goes through the same slabs on its own, so sending email never moves the video lines.
  const email = toPaise((emails ?? 0) * p.emailEur * p.eurToInr);
  const emailMarkup = marginOn(email, p.marginSlabs);
  const feeMinutes = Math.max(0, watchSeconds / 60 - p.platformFeeAfterMinutes);
  const builtUp = Math.min(toPaise(p.platformFeeInr), toPaise(feeMinutes * p.platformFeePerMinuteInr));
  const platformFee = Math.min(builtUp, Math.max(0, creditInr - bunny - markup - email - emailMarkup));
  return {
    storageGb,
    bandwidthGb,
    storage: toPaise(storageInr),
    bandwidth: toPaise(bandwidthInr),
    bunny,
    markup,
    // Storage fills the first slabs, so its line stays the same however much is watched.
    storageMarkup: marginOn(toPaise(storageInr), p.marginSlabs),
    email,
    emailMarkup,
    platformFee,
    ourFee: markup + emailMarkup + platformFee,
    total: bunny + markup + email + emailMarkup + platformFee,
  };
}

// The bill as the creator sees it: the same total in all-inclusive lines, with our fee inside them:
// the platform fee is in the watching line, so that line is 0 until someone watches. The amounts of our service charge and platform fee stay out of it (they are on /admin/usage).
export function customerBill(bill) {
  const storage = bill.storage + bill.storageMarkup;
  const email = bill.email + bill.emailMarkup;
  return { storage, watching: bill.total - storage - email, email, total: bill.total };
}

// Roughly how many more hours of watching a balance covers: what one hour costs (Bunny's streaming plus our
// highest margin on it, so it never promises too much), in paise. Storage and the platform fee are not counted here, so this is the watching room left.
export function watchHoursFor(balanceInr, pricing) {
  const p = pricingFor(pricing);
  const perHourInr = estimateBandwidthGb(3600, p.streamMbps) * p.bandwidthUsdPerGb * p.usdToInr * (1 + Math.max(...p.marginSlabs.map((s) => s.percent)) / 100);
  return perHourInr > 0 ? Math.max(0, balanceInr / 100 / perHourInr) : 0;
}
