import { CUSTOMERS } from "../../customers/index.js";
import { checkBrand } from "@/lib/brand-check";

// The list of every customer, for tests and checks. The pages never import this: they get only their own
// brand through "@customer-brand" (see src/lib/site.js and next.config.mjs).

export { checkBrand };

const DEFAULT = "academypilot";

export function brandFor(id) {
  const key = id || DEFAULT;
  const brand = CUSTOMERS[key];
  if (!brand) throw new Error(`Unknown customer: ${key}`);
  return checkBrand(brand);
}
