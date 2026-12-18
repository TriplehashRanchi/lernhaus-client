import { z } from "zod";
import { slugSchemaKeeping } from "@/lib/slug";
import { plainTextLength } from "@/lib/rich-text";
import { parseWebUrl } from "@/lib/video";

export const MIN_PRICE_PAISE = 100; // Razorpay minimum is ₹1
export const MAX_PRICE_PAISE = 50_000_000; // ₹5,00,000
export const TITLE_MAX = 100;
export const SUCCESS_MAX = 500;
export const REDIRECT_MAX = 500;
export const MAX_CUSTOM_FIELDS = 10;
export const FIELD_TITLE_MAX = 80;
export const FIELD_HELP_MAX = 200;
export const ANSWER_MAX = 300;
export const MAX_OPTIONS = 20;
export const BUTTON_TEXT_MAX = 20;
export const SCRIPT_MAX = 10000;

// The extra questions a creator adds to checkout: a short-text box or a dropdown (pick one of the options) each, with a title, optional help text, and whether
// the buyer may leave it empty. A hidden field is not shown at checkout: every order simply gets its fixed value (to tell
// offers or sources apart in the answers). Saved on the offer as [{ id, title, help, optional, hidden, value, type, options }].
export const customFieldsSchema = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(40),
      title: z.string().trim().min(1, "Enter a title").max(FIELD_TITLE_MAX, `Use ${FIELD_TITLE_MAX} characters or fewer`),
      help: z.string().trim().max(FIELD_HELP_MAX, `Use ${FIELD_HELP_MAX} characters or fewer`),
      type: z.enum(["text", "dropdown"]).default("text"),
      options: z.array(z.string().trim().min(1).max(FIELD_TITLE_MAX)).max(MAX_OPTIONS).default([]),
      optional: z.boolean(),
      hidden: z.boolean().default(false),
      value: z.string().trim().max(ANSWER_MAX, `Use ${ANSWER_MAX} characters or fewer`).default(""),
    })
      .refine((f) => !f.hidden || f.value, { message: "Enter the value for a hidden field" })
      .refine((f) => f.type !== "dropdown" || (!f.hidden && new Set(f.options).size >= 2), { message: "Add at least two different options to a dropdown" })
  )
  .max(MAX_CUSTOM_FIELDS, `Add up to ${MAX_CUSTOM_FIELDS} fields`);

// The link the buyer arrived through, kept when it carries UTM tags: an http(s) address with at least one utm_ parameter,
// at most 1000 characters. Anything else is dropped (null).
export function cleanUtmLink(raw) {
  const text = String(raw ?? "").trim();
  if (!text || text.length > 1000) return null;
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (![...url.searchParams.keys()].some((k) => k.toLowerCase().startsWith("utm_"))) return null;
  return url.href;
}

// Checks the buyer's answers against the offer's fields (from our database, never the browser's copy). Returns
// { answers: [{ title, value }] } in the fields' order, or { error, fieldErrors: { [fieldId]: message } }.
export function checkAnswers(fields, given) {
  const list = Array.isArray(fields) ? fields : [];
  const raw = given && typeof given === "object" ? given : {};
  const answers = [];
  const fieldErrors = {};
  for (const f of list) {
    if (f.hidden) {
      if (f.value) answers.push({ title: f.title, value: String(f.value).slice(0, ANSWER_MAX) });
      continue;
    }
    const value = String(raw[f.id] ?? "").replace(/\s+/g, " ").trim().slice(0, ANSWER_MAX + 1);
    if (!value) {
      if (!f.optional) fieldErrors[f.id] = "This field is required";
      continue;
    }
    if (f.type === "dropdown" && !(f.options ?? []).includes(value)) fieldErrors[f.id] = "Pick one of the options";
    else if (value.length > ANSWER_MAX) fieldErrors[f.id] = `Use ${ANSWER_MAX} characters or fewer`;
    else answers.push({ title: f.title, value });
  }
  if (Object.keys(fieldErrors).length) return { error: "Please check your details.", fieldErrors };
  return { answers };
}

// Shape of a saved offer after the form values are parsed. Prices are already in paise.
// `currentSlug` is the link of the offer being edited (null for a new one): keeping it is allowed even if it is now a
// reserved name; a new offer, or a change of link, cannot take a reserved name.
export const offerSchema = (currentSlug = null) =>
  z
    .object({
      title: z.string().trim().min(1, "Enter a title").max(TITLE_MAX, `Use ${TITLE_MAX} characters or fewer`),
      description: z
        .string()
        .refine((v) => plainTextLength(v) > 0, "Add a description")
        .refine((v) => v.length <= 20000, "The description is too long"),
      type: z.enum(["ONE_TIME", "FREE"]),
      priceInr: z.number().int().min(0).max(MAX_PRICE_PAISE),
      compareAtPriceInr: z.number().int().min(0).max(MAX_PRICE_PAISE).nullable(),
      slug: slugSchemaKeeping(currentSlug),
      // The receipt's button: the creator's text and link (empty = our "Start learning"), or hidden.
      buttonText: z.string().trim().max(BUTTON_TEXT_MAX, `Use ${BUTTON_TEXT_MAX} characters or fewer`).default(""),
      buttonUrl: z
        .string()
        .trim()
        .max(REDIRECT_MAX, `Use ${REDIRECT_MAX} characters or fewer`)
        .transform((v, ctx) => {
          if (!v) return null;
          const url = parseWebUrl(v);
          if (!url) {
            ctx.addIssue({ code: "custom", message: "Enter a web address, like https://chat.whatsapp.com/abc" });
            return z.NEVER;
          }
          return url;
        })
        .default(null),
      buttonHidden: z.boolean().default(false),
      redirectDelaySec: z.number().int().min(0, "Use 0 to 10 seconds").max(10, "Use 0 to 10 seconds").default(0),
      customFields: customFieldsSchema.default([]),
      customScript: z.string().trim().max(SCRIPT_MAX, `Use ${SCRIPT_MAX} characters or fewer`).default(""),
      successMessage: z.string().trim().max(SUCCESS_MAX, `Use ${SUCCESS_MAX} characters or fewer`),
      courseIds: z.array(z.string().min(1)).max(50),
      // Empty = show our receipt. Otherwise an http(s) address; "example.com/thanks" gets https:// added.
      redirectUrl: z
        .string()
        .trim()
        .max(REDIRECT_MAX, `Use ${REDIRECT_MAX} characters or fewer`)
        .transform((v, ctx) => {
          if (!v) return null;
          const url = parseWebUrl(v);
          if (!url) {
            ctx.addIssue({ code: "custom", message: "Enter a web address, like https://example.com/thanks" });
            return z.NEVER;
          }
          return url;
        }),
    })
    .superRefine((v, ctx) => {
      if (!v.buttonHidden && Boolean(v.buttonText) !== Boolean(v.buttonUrl)) {
        ctx.addIssue({ code: "custom", path: [v.buttonText ? "buttonUrl" : "buttonText"], message: "Add both the button text and its link" });
      }
      if (v.type === "ONE_TIME") {
        if (v.priceInr < MIN_PRICE_PAISE) {
          ctx.addIssue({ code: "custom", path: ["price"], message: "The minimum price is ₹1" });
        }
        if (v.compareAtPriceInr != null && v.compareAtPriceInr <= v.priceInr) {
          ctx.addIssue({
            code: "custom",
            path: ["compareAtPrice"],
            message: "The original price must be higher than the price",
          });
        }
      }
    });

// Reasons an offer cannot be published yet. An empty list means it can go live.
// `offer.items` must include each course's status. A creator can publish a paid offer before adding
// payout details: earnings build up in their ledger and are paid out once the details are verified.
export function publishBlockers(offer) {
  const out = [];
  if (!offer.title?.trim()) out.push("Add a title");
  if (plainTextLength(offer.description) === 0) out.push("Add a description");
  // An offer with no courses is a payment page (a call, a service, a donation). One with courses needs one of
  // them published, or there would be nothing to give the buyer.
  const published = offer.items.filter((i) => i.course.status === "PUBLISHED").length;
  if (offer.items.length > 0 && published === 0) out.push("Publish one of its courses, or remove the courses to sell it as a payment page");
  if (offer.type === "ONE_TIME") {
    if (offer.priceInr < MIN_PRICE_PAISE) out.push("Set a price of at least ₹1");
  }
  return out;
}

// Where to send the buyer after a purchase when the creator set their own page: that address with what happened
// added, like Razorpay does, so their page can tell who paid. status is "paid", "registered" (free, or a coupon
// took the whole price) or "already_owned" (nothing new was bought, so there is no order).
export function redirectTarget({ redirectUrl, order = null, status }) {
  const url = new URL(redirectUrl);
  url.searchParams.set("status", status);
  if (order) {
    url.searchParams.set("order_id", order.id);
    if (order.razorpayPaymentId) url.searchParams.set("payment_id", order.razorpayPaymentId);
  }
  return url.toString();
}
