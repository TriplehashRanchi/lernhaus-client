import { z } from "zod";
import { slugSchemaKeeping } from "@/lib/slug";
import { plainTextLength } from "@/lib/rich-text";
import { parseWebUrl } from "@/lib/video";

export const MIN_PRICE_PAISE = 100; // Razorpay minimum is ₹1
export const MAX_PRICE_PAISE = 50_000_000; // ₹5,00,000
export const TITLE_MAX = 100;
export const SUCCESS_MAX = 500;
export const REDIRECT_MAX = 500;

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
