"use server";

import { db } from "@/lib/db";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";

// Step 1 of checkout: validate what the buyer typed and make sure the offer can be bought.
// Taking payment (Razorpay) and creating the buyer's account come next in M5, so for now this
// stops after validation and says checkout is not open yet. Nothing is created or charged.
export async function startCheckout(offerId, details) {
  const name = nameSchema.safeParse(details?.name);
  const email = emailSchema.safeParse(details?.email);
  const phone = phoneSchema.safeParse(details?.phone);
  const fieldErrors = {};
  if (!name.success) fieldErrors.name = name.error.issues[0].message;
  if (!email.success) fieldErrors.email = email.error.issues[0].message;
  if (!phone.success) fieldErrors.phone = phone.error.issues[0].message;
  if (Object.keys(fieldErrors).length) return { error: "Please check your details.", fieldErrors };

  const offer = await db.offer.findFirst({
    where: { id: String(offerId ?? ""), status: "PUBLISHED" },
    select: { id: true },
  });
  if (!offer) return { error: "This offer is no longer available." };

  return { error: "Payments are not open yet. Please check back soon.", notReady: true };
}
