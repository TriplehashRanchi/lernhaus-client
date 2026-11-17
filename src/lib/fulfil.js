import { db } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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
  });
}
