import { slugSchema } from "@/lib/slug";

// Checks a customer folder's brand (customers/<id>/brand.js). Kept apart from the list of all customers
// so the pages, which import this, never bundle the other customers.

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
  // Optional: the picture on the right of the login page.
  if (brand.assets?.loginImage) {
    for (const f of ["file", "width", "height"]) need(brand, `assets.loginImage.${f}`, brand.assets.loginImage[f]);
  }
  if (!Array.isArray(brand.features)) throw new Error(`Customer ${brand.id} is missing features`);
  // This file reaches browsers, so our rates must not be in it (they live in src/lib/usage-rates.js).
  if (brand.usage) throw new Error(`Customer ${brand.id} has usage rates in brand.js: move them to src/lib/usage-rates.js`);
  if (brand.mode === "academy") {
    need(brand, "school.slug", brand.school?.slug);
    if (!slugSchema.safeParse(brand.school.slug).success) throw new Error(`Customer ${brand.id} has an invalid school.slug: ${brand.school.slug}`);
    need(brand, "legal", brand.legal);
    for (const f of ["businessName", "address", "phone", "email"]) need(brand, `legal.${f}`, brand.legal[f]);
  }
  return brand;
}
