import { CUSTOMERS } from "../../customers/index.js";

// Reads and checks a customer folder (customers/<id>/brand.js). A deployment with a missing or
// misspelled customer must fail at build time, never ship another customer's branding.

const DEFAULT = "academypilot";
const SHADES = ["50", "100", "500", "600", "700", "900"];

function need(brand, field, value) {
  if (value === undefined || value === null || value === "") throw new Error(`Customer ${brand.id} is missing ${field}`);
}

export function checkBrand(brand) {
  need(brand, "id", brand.id);
  if (brand.mode !== "marketplace" && brand.mode !== "academy") throw new Error(`Customer ${brand.id} has an unknown mode: ${brand.mode}`);
  need(brand, "name", brand.name);
  for (const s of SHADES) need(brand, `colors.${s}`, brand.colors?.[s]);
  for (const a of ["icon", "textLogoLight", "textLogoDark"]) need(brand, `assets.${a}`, brand.assets?.[a]);
  need(brand, "assets.textLogoSize", brand.assets?.textLogoSize);
  need(brand, "assets.emailLogo", brand.assets?.emailLogo?.file);
  if (!Array.isArray(brand.features)) throw new Error(`Customer ${brand.id} is missing features`);
  if (brand.mode === "academy") {
    need(brand, "school.slug", brand.school?.slug);
    need(brand, "legal", brand.legal);
    for (const f of ["businessName", "address", "phone", "email"]) need(brand, `legal.${f}`, brand.legal[f]);
  }
  return brand;
}

export function brandFor(id) {
  const key = id || DEFAULT;
  const brand = CUSTOMERS[key];
  if (!brand) throw new Error(`Unknown customer: ${key}`);
  return checkBrand(brand);
}
