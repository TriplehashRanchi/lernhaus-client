"use server";

import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { VISITOR_COOKIE, refCookie } from "@/lib/affiliate-meta";
import { affiliateForCheckout } from "@/lib/affiliate-sales";
import { recordClick } from "@/lib/affiliates";
import { createClient } from "@/lib/supabase/server";
import { completePaidOrder, grantOffer, resolveBuyerAccount } from "@/lib/fulfil";
import { createRazorpayOrder, orderMode, paymentsConfigured, publicKeyId, verifyPaymentSignature } from "@/lib/razorpay";
import { receiptPath } from "@/lib/receipt";
import { checkAnswers, cleanUtmLink, redirectTarget } from "@/lib/offers";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";
import { isAdminEmail } from "@/lib/admin-emails";
import { clientIp, rateLimit, waitText } from "@/lib/rate-limit";
import { applyCoupon, couponLabel } from "@/lib/coupons";
import { isDemoEmail } from "@/lib/demo/constants";
import { whatsappOn } from "@/lib/whatsapp";

const MAX_CHECKOUTS_PER_EMAIL_PER_HOUR = 10;

const offerInclude = { items: { include: { course: { select: { status: true } } } }, creator: true };

// What the page shows once the buyer has access. A purchase never signs anyone in: the buyer
// proves the email is theirs with a login code. The one exception is a buyer who is already
// signed in as this same account.
//   mode "signed-in"      -> the buyer was already signed in as this account
//   mode "login-required" -> they log in with a code (access is already on the account)
function finish({ user, offer, already, viewerId, order }) {
  const mode = viewerId === user.id ? "signed-in" : "login-required";
  return {
    ok: true,
    mode,
    already: Boolean(already),
    message: offer.successMessage ?? "",
    offerTitle: offer.title,
    redirect: afterPurchase({ offer, already, order }),
  };
}

// Where the buyer goes next. When the creator set their own page, there, straight away, with what happened in
// the address (like Razorpay). Otherwise a new purchase has our receipt page; when the buyer already owned
// everything there is no new order, so the checkout just says so.
function afterPurchase({ offer, already, order }) {
  if (offer.redirectUrl) {
    // With a delay, a new purchase shows our receipt first, and the receipt page sends the buyer on.
    if (order && !already && offer.redirectDelaySec > 0) return receiptPath({ creatorSlug: offer.creator.slug, offerSlug: offer.slug, orderId: order.id });
    if (order && !already) return redirectTarget({ redirectUrl: offer.redirectUrl, order, status: order.amountInr > 0 ? "paid" : "registered" });
    if (already) return redirectTarget({ redirectUrl: offer.redirectUrl, status: "already_owned" });
  }
  return order && !already ? receiptPath({ creatorSlug: offer.creator.slug, offerSlug: offer.slug, orderId: order.id }) : null;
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
//  - Paid offers create a Razorpay order on the platform's account and return what the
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

  // Per-address limit, so one machine cannot start checkouts for thousands of emails.
  const gate = await rateLimit({ key: `checkout:ip:${await clientIp()}`, max: 20, windowSeconds: 10 * 60 });
  if (!gate.ok) return { error: `Too many attempts. Please try again in ${waitText(gate.retryAfter)}.` };

  // One account has one role. An email that belongs to a creator or an admin account cannot be used
  // to buy: whoever it is uses a different email for learning.
  const owner = await db.user.findUnique({ where: { email: email.data }, select: { creator: { select: { id: true } } } });
  // The shared demo accounts (and the sample students' addresses) cannot buy either.
  if (isDemoEmail(email.data)) {
    const message = "The demo accounts can't be used to buy. Please use a different email address.";
    return { error: message, fieldErrors: { email: message } };
  }
  if (owner?.creator || isAdminEmail(email.data)) {
    const message = "This email is used for a creator or admin account. Please use a different email address to buy.";
    return { error: message, fieldErrors: { email: message } };
  }

  const offer = await db.offer.findFirst({
    where: { id: String(offerId ?? ""), status: "PUBLISHED" },
    include: offerInclude,
  });
  if (!offer) return { error: "This offer is no longer available." };
  const published = offer.items.filter((i) => i.course.status === "PUBLISHED");
  // No courses at all is a payment page; courses that are all unpublished means it isn't ready.
  if (offer.items.length > 0 && published.length === 0) return { error: "This offer is not ready yet. Please check back soon." };

  // The answers to the offer's custom fields, checked against the fields saved in our database.
  const checked = checkAnswers(offer.customFields, details?.answers);
  if (checked.error) return checked;
  const answers = checked.answers.length ? checked.answers : null;
  const utmLink = cleanUtmLink(details?.utm);
  // The buyer ticked "send me updates on WhatsApp". Marketing messages go only to people who did.
  const whatsappConsentAt = details?.whatsapp === true && whatsappOn() ? new Date() : null;

  // A coupon is checked again here from the database; the price shown in the browser is only a preview.
  let applied = null;
  const couponCode = String(details?.coupon ?? "").trim();
  if (couponCode && offer.type !== "FREE") {
    const res = await applyCoupon(offer, couponCode);
    if (res.error) return { error: res.error, fieldErrors: { coupon: res.error } };
    applied = res;
  }
  const amountInr = applied ? applied.finalInr : offer.priceInr;
  const couponFields = applied ? { couponId: applied.coupon.id, couponCode: applied.coupon.code, discountInr: applied.discountInr } : {};

  // Per-email guard (the per-address guard is above).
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
      const { user } = await resolveBuyerAccount(buyer);
      const granted = await grantOffer({ offer, user, buyer, answers, utmLink, whatsappConsentAt });
      return finish({ user, offer, already: granted.already, viewerId: viewer, order: granted.order });
    }

    // A coupon that takes the whole price off: access straight away, no payment window.
    if (amountInr === 0 && applied) {
      const { user } = await resolveBuyerAccount(buyer);
      const granted = await grantOffer({
        offer,
        user,
        buyer,
        amountInr: 0,
        answers,
        utmLink,
        whatsappConsentAt,
        coupon: { id: applied.coupon.id, code: applied.coupon.code, discountInr: applied.discountInr },
      });
      return finish({ user, offer, already: granted.already, viewerId: viewer, order: granted.order });
    }

    // ---- paid
    const creator = offer.creator;
    // The demo school is paid for with Razorpay's test keys, everyone else with the live ones. The
    // choice is made here, once, and the order remembers it. It never falls back to the other keys.
    const mode = creator.isDemo ? "test" : "live";
    if (!paymentsConfigured(mode)) {
      return { error: "Payments are not available right now. Please try again later." };
    }

    // A buyer who already has everything in this offer is not charged again.
    // (A payment page has nothing to own: every payment is a new order.)
    const existing = published.length > 0 ? await db.user.findUnique({ where: { email: buyer.email } }) : null;
    if (existing) {
      const owned = await db.enrollment.count({
        where: { userId: existing.id, courseId: { in: published.map((i) => i.courseId) } },
      });
      if (owned === published.length) {
        return finish({ user: existing, offer, already: true, viewerId: viewer });
      }
    }

    // Whose affiliate link brought this buyer, if any.
    const code = (await cookies()).get(refCookie(creator.slug))?.value;
    const affiliateId = await affiliateForCheckout({ offer, code, buyerEmail: buyer.email, viewerId: viewer });

    const row = await db.order.create({
      data: {
        offerId: offer.id,
        affiliateId,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        ...(answers ? { answers } : {}),
        ...(utmLink ? { utmLink } : {}),
        ...(whatsappConsentAt ? { whatsappConsentAt } : {}),
        amountInr, // always worked out from our database (price minus any coupon)
        status: "CREATED",
        testMode: mode === "test",
        ...couponFields,
      },
    });
    let rzp;
    try {
      rzp = await createRazorpayOrder({
        amountInr,
        receipt: row.id,
        notes: { orderId: row.id, offerId: offer.id },
        mode,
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
        keyId: publicKeyId(mode),
        orderId: rzp.id,
        amount: amountInr,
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
  const gate = await rateLimit({ key: `confirm:ip:${await clientIp()}`, max: 40, windowSeconds: 10 * 60 });
  if (!gate.ok) return { error: `Too many attempts. Please try again in ${waitText(gate.retryAfter)}.` };

  const order = await db.order.findUnique({
    where: { razorpayOrderId: orderId },
    include: { offer: { include: offerInclude } },
  });
  if (!order) return { error: "The payment could not be verified." };

  let valid = false;
  try {
    valid = verifyPaymentSignature({ orderId, paymentId, signature, mode: orderMode(order) });
  } catch {
    valid = false;
  }
  if (!valid) return { error: "The payment could not be verified. If money was taken, it will be matched to your order shortly." };

  try {
    const result = await completePaidOrder({ orderId: order.id, paymentId });
    if (result.refunded || !result.user) return { error: "This order has already been refunded." };
    return finish({
      user: result.user,
      offer: order.offer,
      already: false,
      viewerId: await viewerId(),
      order: result.order,
    });
  } catch (e) {
    console.error("confirmPayment failed", e);
    return { error: "We received your payment but could not finish setting up access. Please do not pay again. Contact the creator if it does not appear within a few minutes." };
  }
}

// Counts a visit through an affiliate link. Called by the offer page; the visitor is told apart by a
// random id the proxy put in their browser.
export async function countAffiliateClick(offerId, code) {
  const gate = await rateLimit({ key: `aff-click:ip:${await clientIp()}`, max: 60, windowSeconds: 10 * 60 });
  if (!gate.ok) return;
  const visitorKey = (await cookies()).get(VISITOR_COOKIE)?.value;
  await recordClick({ offerId: String(offerId ?? ""), code, visitorKey, viewerId: await viewerId() });
}

// "Apply" in checkout: shows what a coupon would take off, without starting a checkout. Limited per
// address so codes cannot be guessed by trying thousands of them.
export async function previewCoupon(offerId, code) {
  const gate = await rateLimit({ key: `coupon:ip:${await clientIp()}`, max: 30, windowSeconds: 10 * 60 });
  if (!gate.ok) return { error: `Too many tries. Please try again in ${waitText(gate.retryAfter)}.` };
  const offer = await db.offer.findFirst({ where: { id: String(offerId ?? ""), status: "PUBLISHED" } });
  if (!offer) return { error: "This offer is no longer available." };
  const res = await applyCoupon(offer, code);
  if (res.error) return { error: res.error };
  return { ok: true, code: res.coupon.code, label: couponLabel(res.coupon), discountInr: res.discountInr, finalInr: res.finalInr };
}
