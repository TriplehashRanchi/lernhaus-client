import { db } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendAccessEmail } from "@/lib/purchase-email";
import { sendRefundWhatsapp } from "@/lib/whatsapp";
import { isAcademy } from "@/lib/site";
import { recordRefund, recordSale, splitAmount } from "@/lib/payments";
import { countCouponUse } from "@/lib/coupons";
import { revokeCertificates } from "@/lib/certificates";
import { cancelAffiliateSale, recordAffiliateSale } from "@/lib/affiliate-sales";

// Everything that turns "someone asked for this offer" into "this person has access".
// Paid offers will use the same functions once Razorpay confirms a payment.

// The app's User row for an auth account. The browser's confirmation and Razorpay's webhook can
// both get here at the same moment for a new buyer; whichever writes second finds the row the
// first one just made instead of failing.
async function ensureUserRow({ id, email, name, phone }) {
  const existing = await db.user.findUnique({ where: { id } });
  if (existing) return existing;
  try {
    return await db.user.create({ data: { id, email, name, phone } });
  } catch (error) {
    if (error?.code !== "P2002") throw error;
    const row = await db.user.findUnique({ where: { id } });
    if (!row) throw error;
    return row;
  }
}

// Finds the buyer's account by email, or creates it. Returns { user, created }.
//   created: true  -> brand-new account made just now for this purchase.
// An account that already existed is never changed, and never signed in automatically
// (anyone can type someone else's email at checkout).
export async function resolveBuyerAccount({ name, email, phone }) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { user: existing, created: false };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    // The buyer never sets a password at checkout, so the account is created ready to use.
    email_confirm: true,
    user_metadata: { full_name: name, phone, guest_checkout: true },
  });

  if (error || !data?.user) {
    // The email may already have an auth account that never logged in (so no User row yet), or
    // two checkouts raced. generateLink returns the existing auth user without changing it.
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const id = link.data?.user?.id;
    if (!id) throw error ?? new Error("Could not create the buyer account");
    const row = await ensureUserRow({ id, email, name, phone });
    return { user: row, created: false };
  }

  const id = data.user.id;
  const row = await ensureUserRow({ id, email, name, phone });
  return { user: row, created: true };
}

// Gives `user` access to every published course in the offer and records the order.
// Safe to run twice: enrollments are unique per (user, course), so a repeat changes nothing.
// Returns { already: true } when the user already had everything.
//   coupon: { id, code, discountInr } when a coupon brought the price to ₹0; it is recorded on the
//   order and counted once.
export async function grantOffer({ offer, user, buyer, amountInr = 0, razorpay = null, coupon = null, answers = null, utmLink = null, whatsappConsentAt = null }) {
  const courseIds = offer.items.filter((i) => i.course.status === "PUBLISHED").map((i) => i.courseId);
  // An offer with no courses is a payment page: every purchase is a new order, with nothing to unlock.
  const paymentPage = offer.items.length === 0;
  if (!paymentPage && courseIds.length === 0) throw new Error("This offer has no published courses");

  return db.$transaction(async (tx) => {
    const owned = paymentPage
      ? []
      : await tx.enrollment.findMany({
          where: { userId: user.id, courseId: { in: courseIds } },
          select: { courseId: true },
        });
    const have = new Set(owned.map((e) => e.courseId));
    if (!paymentPage && have.size === courseIds.length) return { already: true };

    const order = await tx.order.create({
      data: {
        offerId: offer.id,
        userId: user.id,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        amountInr,
        ...(answers ? { answers } : {}),
        ...(utmLink ? { utmLink } : {}),
        ...(whatsappConsentAt ? { whatsappConsentAt } : {}),
        status: "PAID",
        paidAt: new Date(),
        ...(razorpay ?? {}),
        ...(coupon ? { couponId: coupon.id, couponCode: coupon.code, discountInr: coupon.discountInr } : {}),
      },
    });
    if (coupon) await countCouponUse(tx, coupon.id);
    await tx.enrollment.createMany({
      data: courseIds.filter((id) => !have.has(id)).map((courseId) => ({ userId: user.id, courseId, orderId: order.id })),
      skipDuplicates: true,
    });
    return { already: false, order };
  }).then(async (result) => {
    // Once per order, only when something new was granted. Never blocks or breaks the purchase.
    if (!result.already) {
      await sendAccessEmail({ order: result.order, offerTitle: offer.title, creatorName: offer.creator?.displayName ?? "", hasCourses: !paymentPage });
    }
    return result;
  });
}

// ---------------------------------------------------------------- paid orders

// Completes an order that was created at checkout (status CREATED). The browser's signature
// check and Razorpay's webhook both call this, in any order and any number of times: the
// CREATED -> PAID switch happens exactly once, so access is granted exactly once.
// Returns { order, user, created, claimed } where claimed says this call did the switch.
export async function completePaidOrder({ orderId, paymentId }) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { offer: { include: { items: { select: { courseId: true } }, creator: { select: { displayName: true } } } } },
  });
  if (!order) throw new Error("Order not found");

  if (order.status === "PAID") {
    const user = order.userId ? await db.user.findUnique({ where: { id: order.userId } }) : null;
    return { order, user, created: false, claimed: false };
  }
  if (order.status === "REFUNDED") return { order, user: null, created: false, claimed: false, refunded: true };

  const buyer = { name: order.buyerName, email: order.buyerEmail, phone: order.buyerPhone };
  const { user, created } = await resolveBuyerAccount(buyer);
  // The buyer paid for the offer, so every course linked to it is theirs, even one that is
  // unpublished right now (it appears for them as soon as it is published again).
  const courseIds = order.offer.items.map((i) => i.courseId);

  const claimed = await db.$transaction(async (tx) => {
    const paidAt = new Date();
    // The commission and the creator's share are fixed at the moment of payment, so a later change
    // of the commission rate never rewrites old orders.
    const split = splitAmount(order.amountInr);
    const switched = await tx.order.updateMany({
      where: { id: order.id, status: "CREATED" },
      data: { status: "PAID", razorpayPaymentId: paymentId, paidAt, userId: user.id, ...split },
    });
    if (switched.count === 0) return false; // another request finished it first
    // A coupon used for this order is counted now, once, when the payment is confirmed.
    await countCouponUse(tx, order.couponId);
    await tx.enrollment.createMany({
      data: courseIds.map((courseId) => ({ userId: user.id, courseId, orderId: order.id })),
      skipDuplicates: true,
    });
    // The creator earns their share, available after the hold period. An academy already has the
    // money in its own gateway, so it keeps no ledger.
    if (!isAcademy()) await recordSale(tx, { order: { id: order.id, ...split }, creatorId: order.offer.creatorId, paidAt });
    // The affiliate who brought the buyer earns their commission (the creator pays it to them).
    await recordAffiliateSale(tx, { order, buyerUserId: user.id, paidAt });
    return true;
  });

  const paid = await db.order.findUnique({ where: { id: order.id } });
  // The access email goes out once, by whichever request actually completed the order.
  if (claimed) {
    await sendAccessEmail({ order: paid, offerTitle: order.offer.title, creatorName: order.offer.creator?.displayName ?? "", hasCourses: courseIds.length > 0 });
  }
  return { order: paid, user, created, claimed };
}

// Razorpay refunded a payment in full: mark the order REFUNDED and take back only the access
// this order granted. A course that another paid order also covers stays with the buyer.
export async function refundOrder({ paymentId }) {
  const order = await db.order.findUnique({
    where: { razorpayPaymentId: paymentId },
    include: { offer: { select: { creatorId: true, title: true, creator: { select: { id: true, isDemo: true, displayName: true } } } } },
  });
  if (!order || order.status === "REFUNDED") return { changed: false };

  const changed = await db.$transaction(async (tx) => {
    // Only one of two simultaneous refund notifications gets to switch the order.
    const switched = await tx.order.updateMany({ where: { id: order.id, status: "PAID" }, data: { status: "REFUNDED" } });
    if (switched.count === 0) return false;
    // The creator's share of this order is taken back from their ledger.
    if (!isAcademy()) await recordRefund(tx, { order, creatorId: order.offer.creatorId });
    await cancelAffiliateSale(tx, order.id);
    const granted = await tx.enrollment.findMany({ where: { orderId: order.id } });
    for (const e of granted) {
      const other = await tx.order.findFirst({
        where: { userId: e.userId, status: "PAID", id: { not: order.id }, offer: { items: { some: { courseId: e.courseId } } } },
        select: { id: true },
      });
      if (other) await tx.enrollment.update({ where: { id: e.id }, data: { orderId: other.id } });
      else {
        await tx.enrollment.delete({ where: { id: e.id } });
        await revokeCertificates(tx, e.userId, e.courseId);
      }
    }
    return true;
  });
  // The buyer is told on WhatsApp, when the school has that message on. It never throws.
  if (changed) await sendRefundWhatsapp(order);
  return { changed };
}
