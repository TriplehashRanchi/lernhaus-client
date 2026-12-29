import { site } from "@/lib/site";
import { pricingFor } from "@/lib/usage-pricing";

// Our video rates for this deployment, including our own fee. Server only: import it from pages, actions and
// other server files, never from a client component. It is kept out of site.js and customers/<id>/brand.js
// because browsers download those.

// A customer with its own rates, by customer id, e.g. astrohealer: { platformFeeInr: 999 }. Whatever is left
// out comes from DEFAULT_USAGE_PRICING.
const CUSTOMER_RATES = {};

export const usagePricing = () => pricingFor(CUSTOMER_RATES[site.id]);
