import { z } from "zod";
import { slugSchemaKeeping } from "@/lib/slug";
import { plainTextLength } from "@/lib/rich-text";

export const MIN_PRICE_PAISE = 100; // Razorpay minimum is ₹1
export const MAX_PRICE_PAISE = 50_000_000; // ₹5,00,000
export const TITLE_MAX = 100;
export const SUCCESS_MAX = 500;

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
  const published = offer.items.filter((i) => i.course.status === "PUBLISHED").length;
  if (published === 0) out.push("Include at least one published course");
  if (offer.type === "ONE_TIME") {
    if (offer.priceInr < MIN_PRICE_PAISE) out.push("Set a price of at least ₹1");
  }
  return out;
}
