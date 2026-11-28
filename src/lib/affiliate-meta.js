// Fixed facts about affiliates. Nothing here touches the database, so the browser and the proxy can use it.

export const REF_PARAM = "ref";
export const CLICK_DAYS = 30; // how long a click keeps counting
export const PERCENT_MIN = 1;
export const PERCENT_MAX = 90;
export const NOTE_MAX = 200;

export const refCookie = (creatorSlug) => `aff_${creatorSlug}`;
export const VISITOR_COOKIE = "aff_visitor";

// The code in a link: capital letters and digits.
export const cleanCode = (value) => {
  const code = String(value ?? "").trim().toUpperCase();
  return /^[A-Z0-9]{4,20}$/.test(code) ? code : null;
};

export const offerPath = (creatorSlug, offerSlug, code) => `/c/${creatorSlug}/${offerSlug}?${REF_PARAM}=${code}`;

// What a sale pays: the percent of what the buyer actually paid, rounded down to the paisa.
export const commissionFor = (amountInr, percent) => Math.floor((amountInr * percent) / 100);

// A UPI address such as name@bank.
export const UPI_PATTERN = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/;
