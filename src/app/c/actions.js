"use server";

import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { grantOffer, resolveBuyerAccount, signInBuyer } from "@/lib/fulfil";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";

const MAX_CHECKOUTS_PER_EMAIL_PER_HOUR = 5;

// Checkout. Free offers are finished here: the buyer's account is found or created, they are
// enrolled in every published course of the offer, and the browser is signed in when it is
// safe to do so. Paid offers (Razorpay) are the next step of M5.
//
// Result: { error, fieldErrors? } or { ok: true, mode, already, message, offerTitle } where
//   mode "new-account"    -> a new account was just created and this browser is signed in
//   mode "signed-in"      -> the buyer was already signed in as this account
//   mode "login-required" -> the email already has an account (or someone else is signed in
//                            here). Access was added to that account; they must log in.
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
    include: { items: { include: { course: { select: { status: true } } } } },
  });
  if (!offer) return { error: "This offer is no longer available." };
  if (offer.type !== "FREE") {
    return { error: "Payments are not open yet. Please check back soon.", notReady: true };
  }
  if (!offer.items.some((i) => i.course.status === "PUBLISHED")) {
    return { error: "This offer is not ready yet. Please check back soon." };
  }

  // Basic abuse guard. A real per-IP rate limit comes with the hardening milestone.
  const recent = await db.order.count({
    where: { buyerEmail: email.data, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= MAX_CHECKOUTS_PER_EMAIL_PER_HOUR) {
    return { error: "Too many attempts for this email. Please try again in an hour." };
  }

  const buyer = { name: name.data, email: email.data, phone: phone.data };
  try {
    const supabase = await createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    const { user, created } = await resolveBuyerAccount(buyer);
    const granted = await grantOffer({ offer, user, buyer });

    let mode = "login-required";
    if (authUser?.id === user.id) mode = "signed-in";
    // Sign in automatically only for an account created a moment ago, and never over the
    // top of somebody else's session.
    else if (created && !authUser && (await signInBuyer(buyer.email))) mode = "new-account";

    return { ok: true, mode, already: granted.already, message: offer.successMessage ?? "", offerTitle: offer.title };
  } catch (e) {
    console.error("startCheckout failed", e);
    return { error: "Something went wrong. Please try again." };
  }
}
