import { db } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendAccessEmail } from "@/lib/purchase-email";

// Everything that turns "someone asked for this offer" into "this person has access".
// Paid offers will use the same functions once Razorpay confirms a payment.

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
    const row = await db.user.upsert({ where: { id }, create: { id, email, name, phone }, update: {} });
    return { user: row, created: false };
  }

  const id = data.user.id;
  const row = await db.user.upsert({ where: { id }, create: { id, email, name, phone }, update: {} });
  return { user: row, created: true };
}

// Signs the browser that is running this server action in as `email`, without a password.
// Only call this for an account created a moment ago in this same request.
export async function signInBuyer(email) {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const token = data?.properties?.hashed_token;
  if (error || !token) return false;
  const supabase = await createClient();
  let result = await supabase.auth.verifyOtp({ token_hash: token, type: "email" });
  if (result.error) result = await supabase.auth.verifyOtp({ token_hash: token, type: "magiclink" });
  return !result.error;
}

// Gives `user` access to every published course in the offer and records the order.
// Safe to run twice: enrollments are unique per (user, course), so a repeat changes nothing.
// Returns { already: true } when the user already had everything.
export async function grantOffer({ offer, user, buyer, amountInr = 0, razorpay = null }) {
  const courseIds = offer.items.filter((i) => i.course.status === "PUBLISHED").map((i) => i.courseId);
  if (courseIds.length === 0) throw new Error("This offer has no published courses");

  return db.$transaction(async (tx) => {
    const owned = await tx.enrollment.findMany({
      where: { userId: user.id, courseId: { in: courseIds } },
      select: { courseId: true },
    });
    const have = new Set(owned.map((e) => e.courseId));
    if (have.size === courseIds.length) return { already: true };

    const order = await tx.order.create({
      data: {
        offerId: offer.id,
        userId: user.id,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        amountInr,
        status: "PAID",
        paidAt: new Date(),
        ...(razorpay ?? {}),
      },
    });
    await tx.enrollment.createMany({
      data: courseIds.filter((id) => !have.has(id)).map((courseId) => ({ userId: user.id, courseId, orderId: order.id })),
      skipDuplicates: true,
    });
    return { already: false, order };
  }).then(async (result) => {
    // Once per order, only when something new was granted. Never blocks or breaks the purchase.
    if (!result.already) {
      await sendAccessEmail({ order: result.order, offerTitle: offer.title, creatorName: offer.creator?.displayName ?? "" });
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
    const switched = await tx.order.updateMany({
      where: { id: order.id, status: "CREATED" },
      data: { status: "PAID", razorpayPaymentId: paymentId, paidAt: new Date(), userId: user.id },
    });
    if (switched.count === 0) return false; // another request finished it first
    await tx.enrollment.createMany({
      data: courseIds.map((courseId) => ({ userId: user.id, courseId, orderId: order.id })),
      skipDuplicates: true,
    });
    return true;
  });

  const paid = await db.order.findUnique({ where: { id: order.id } });
  // The access email goes out once, by whichever request actually completed the order.
  if (claimed) {
    await sendAccessEmail({ order: paid, offerTitle: order.offer.title, creatorName: order.offer.creator?.displayName ?? "" });
  }
  return { order: paid, user, created, claimed };
}

// A guest account made by a checkout in the last few minutes, that nobody has signed in to
// yet, may be signed in by the browser that just proved payment. The webhook can create the
// account a moment before the browser's confirmation arrives, so "created in this request" is
// not enough on its own. Any older or already-used account always has to log in.
export async function canAutoSignInGuest(userId) {
  try {
    const { data } = await createAdminClient().auth.admin.getUserById(userId);
    const u = data?.user;
    if (!u) return false;
    const fresh = Date.now() - new Date(u.created_at).getTime() < 10 * 60 * 1000;
    return u.user_metadata?.guest_checkout === true && !u.last_sign_in_at && fresh;
  } catch {
    return false;
  }
}

// Razorpay refunded a payment in full: mark the order REFUNDED and take back only the access
// this order granted. A course that another paid order also covers stays with the buyer.
export async function refundOrder({ paymentId }) {
  const order = await db.order.findUnique({ where: { razorpayPaymentId: paymentId } });
  if (!order || order.status === "REFUNDED") return { changed: false };

  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: order.id }, data: { status: "REFUNDED" } });
    const granted = await tx.enrollment.findMany({ where: { orderId: order.id } });
    for (const e of granted) {
      const other = await tx.order.findFirst({
        where: { userId: e.userId, status: "PAID", id: { not: order.id }, offer: { items: { some: { courseId: e.courseId } } } },
        select: { id: true },
      });
      if (other) await tx.enrollment.update({ where: { id: e.id }, data: { orderId: other.id } });
      else await tx.enrollment.delete({ where: { id: e.id } });
    }
  });
  return { changed: true };
}
