import { brandFor } from "@/lib/customers";

// Who this deployment is: the customer folder picked by NEXT_PUBLIC_CUSTOMER (customers/<id>/brand.js).
// NEXT_PUBLIC_ so the browser bundle gets the same answer; it is fixed when the site is built.
export const site = {
  ...brandFor(process.env.NEXT_PUBLIC_CUSTOMER),
  // PLACEHOLDER: final creator subscription price is still an open question (marketplace only).
  price: { amount: "₹499", period: "month", isPlaceholder: true },
};

// One school on its own domain, paid straight into its own gateway (see the white-label design).
export const isAcademy = () => site.mode === "academy";
// A feature switched on for this deployment only (customers/<id>/brand.js "features").
export const hasFeature = (key) => site.features.includes(key);
