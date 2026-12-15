// "@customer-brand" is customers/<NEXT_PUBLIC_CUSTOMER>/brand.js, chosen when the site is built
// (next.config.mjs, vitest.config.mjs), so only this deployment's brand reaches its pages.
import brand from "@customer-brand";
import { checkBrand } from "@/lib/brand-check";
import { pricingFor } from "@/lib/usage-pricing";

// Who this deployment is: the customer folder picked by NEXT_PUBLIC_CUSTOMER (customers/<id>/brand.js).
// NEXT_PUBLIC_ so the browser bundle gets the same answer; it is fixed when the site is built.
export const site = {
  ...checkBrand(brand),
  // What this customer pays for video (customers/<id>/brand.js "usage", the rest from usage-pricing.js).
  usage: pricingFor(brand.usage),
  // PLACEHOLDER: final creator subscription price is still an open question (marketplace only).
  price: { amount: "₹499", period: "month", isPlaceholder: true },
};

// One school on its own domain, paid straight into its own gateway (see the white-label design).
export const isAcademy = () => site.mode === "academy";
// A feature switched on for this deployment only (customers/<id>/brand.js "features").
export const hasFeature = (key) => site.features.includes(key);
