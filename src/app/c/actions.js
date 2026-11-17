"use server";

import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { createClient } from "@/lib/supabase/server";
import { canAutoSignInGuest, completePaidOrder, grantOffer, resolveBuyerAccount, signInBuyer } from "@/lib/fulfil";
import { createRazorpayOrder, verifyPaymentSignature } from "@/lib/razorpay";
import { receiptPath } from "@/lib/receipt";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";

const MAX_CHECKOUTS_PER_EMAIL_PER_HOUR = 10;

const offerInclude = { items: { include: { course: { select: { status: true } } } }, creator: true };

// What the page shows once the buyer has access, and whether this browser can be signed in.
//   mode "new-account"    -> a new account was just created and this browser is signed in
//   mode "signed-in"      -> the buyer was already signed in as this account
//   mode "login-required" -> the email already has an account (or someone else is signed in
//                            here). Access was added to that account; they must log in.
async function finish({ user, created, offer, already, viewerId, proven, order }) {
  let mode = "login-required";
  if (viewerId === user.id) mode = "signed-in";
  else if (!viewerId) {
    // Free checkout: only a brand-new account. Paid checkout: the browser also proved the
    // payment with a valid signature, so a fresh guest account made moments ago is fine too.
    const allowed = created || (proven && (await canAutoSignInGuest(user.id)));
    if (allowed && (await signInBuyer(user.email))) mode = "new-account";
  }
  return {
    ok: true,
    mode,
    already: Boolean(already),
    message: offer.successMessage ?? "",
    offerTitle: offer.title,
    // A new purchase has a confirmation page. When the buyer already owned everything there is
    // no new order, so the page just says so.
    redirect: order && !already ? receiptPath({ creatorSlug: offer.creator.slug, offerSlug: offer.slug, orderId: order.id }) : null,
  };
}

async function viewerId() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// Checkout.
//  - Free offers finish here: account found or created, enrolled, signed in when safe.
//  - Paid offers create a Razorpay order on the creator's own account and return what the
//    browser needs to open the payment window. Nothing is granted until the payment is
//    confirmed (confirmPayment below, or Razorpay's webhook).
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
    include: offerInclude,
  });
  if (!offer) return { error: "This offer is no longer available." };
  const published = offer.items.filter((i) => i.course.status === "PUBLISHED");
  if (published.length === 0) return { error: "This offer is not ready yet. Please check back soon." };

  // Basic abuse guard. A real per-IP rate limit comes with the hardening milestone.
  const recent = await db.order.count({
    where: { buyerEmail: email.data, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= MAX_CHECKOUTS_PER_EMAIL_PER_HOUR) {
    return { error: "Too many attempts for this email. Please try again in an hour." };
  }

  const buyer = { name: name.data, email: email.data, phone: phone.data };
  try {
    const viewer = await viewerId();

    if (offer.type === "FREE") {
      const { user, created } = await resolveBuyerAccount(buyer);
      const granted = await grantOffer({ offer, user, buyer });
      return await finish({ user, created, offer, already: granted.already, viewerId: viewer, proven: false, order: granted.order });
    }

    // ---- paid
    const creator = offer.creator;
    if (!creator.razorpayKeyId || !creator.razorpayKeySecret) {
      return { error: "This creator has not set up payments yet. Please check back soon." };
    }

    // A buyer who already has everything in this offer is not charged again.
    const existing = await db.user.findUnique({ where: { email: buyer.email } });
    if (existing) {
      const owned = await db.enrollment.count({
        where: { userId: existing.id, courseId: { in: published.map((i) => i.courseId) } },
      });
      if (owned === published.length) {
        return await finish({ user: existing, created: false, offer, already: true, viewerId: viewer, proven: false });
      }
    }

    const row = await db.order.create({
      data: {
        offerId: offer.id,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        amountInr: offer.priceInr, // always from our database
        status: "CREATED",
      },
    });
    let rzp;
    try {
      rzp = await createRazorpayOrder(creator, {
        amountInr: offer.priceInr,
        receipt: row.id,
        notes: { orderId: row.id, offerId: offer.id },
      });
      await db.order.update({ where: { id: row.id }, data: { razorpayOrderId: rzp.id } });
    } catch (e) {
      await db.order.delete({ where: { id: row.id } }).catch(() => {});
      console.error("createRazorpayOrder failed", e?.error ?? e?.message ?? e);
      return { error: "Could not start the payment. Please try again in a moment." };
    }

    return {
      ok: true,
      payment: {
        keyId: creator.razorpayKeyId,
        orderId: rzp.id,
        amount: offer.priceInr,
        currency: "INR",
        name: creator.displayName,
        description: offer.title,
        // Razorpay's window expects the plain 10-digit number for Indian mobiles.
        prefill: { name: buyer.name, email: buyer.email, contact: buyer.phone.replace(/^\+91/, "") },
      },
    };
  } catch (e) {
    console.error("startCheckout failed", e);
    return { error: "Something went wrong. Please try again." };
  }
}

// Called by the browser right after Razorpay's window reports a successful payment. The
// signature proves Razorpay really confirmed this payment; only then is access granted.
// Razorpay's webhook may get there first or second. Either way it happens exactly once.
export async function confirmPayment(response) {
  const orderId = String(response?.razorpayOrderId ?? "");
  const paymentId = String(response?.razorpayPaymentId ?? "");
  const signature = String(response?.razorpaySignature ?? "");
  if (!orderId || !paymentId || !signature) return { error: "The payment could not be verified." };

  const order = await db.order.findUnique({
    where: { razorpayOrderId: orderId },
    include: { offer: { include: offerInclude } },
  });
  const secret = order?.offer.creator.razorpayKeySecret;
  if (!order || !secret) return { error: "The payment could not be verified." };

  let valid = false;
  try {
    valid = verifyPaymentSignature({ orderId, paymentId, signature, keySecret: decrypt(secret) });
  } catch {
    valid = false;
  }
  if (!valid) return { error: "The payment could not be verified. If money was taken, it will be matched to your order shortly." };

  try {
    const result = await completePaidOrder({ orderId: order.id, paymentId });
    if (result.refunded || !result.user) return { error: "This order has already been refunded." };
    return await finish({
      user: result.user,
      created: result.created,
      offer: order.offer,
      already: false,
      viewerId: await viewerId(),
      proven: true,
      order: result.order,
    });
  } catch (e) {
    console.error("confirmPayment failed", e);
    return { error: "We received your payment but could not finish setting up access. Please do not pay again. Contact the creator if it does not appear within a few minutes." };
  }
}
