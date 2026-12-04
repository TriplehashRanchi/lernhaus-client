import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { cleanCode, commissionFor } from "@/lib/affiliate-meta";
import { priceWithCoupon } from "@/lib/coupons";
import { availableAtFor, splitAmount } from "@/lib/payments";
import { sampleStudentEmail } from "@/lib/demo/constants";
import { DAY, HOUR, MINUTE, ago, earliest, istDay, later, makeId, mustFind, recentMoments, shuffled, spreadPick } from "./seed-tools.js";

// The demo school's students and money: the sample students, about three months of test-mode orders with the ledger
// rows a real payment writes, coupon uses, refunds, and affiliates with their sales.

// The 40 sample students: User rows on the demo domain with no sign-in account behind them.
export async function seedStudents({ content, now }) {
  const since = ago(now, (content.sales.overDays + 7) * DAY);
  const rows = content.students.map((name, i) => ({
    id: randomUUID(),
    email: sampleStudentEmail(i + 1),
    name,
    phone: `98${String(i + 1).padStart(8, "0")}`,
    createdAt: later(since, i * HOUR),
  }));
  // A reset deletes these first; if one was left behind, it is used again rather than failing.
  await db.user.createMany({ data: rows, skipDuplicates: true });
  const saved = await db.user.findMany({ where: { email: { in: rows.map((r) => r.email) } }, select: { id: true, email: true, name: true, phone: true } });
  const byEmail = new Map(saved.map((u) => [u.email, u]));
  return rows.map((r) => byEmail.get(r.email));
}

async function seedAffiliates({ creatorId, content, person, since }) {
  const rows = content.affiliates.map((a) => {
    const code = cleanCode(a.code);
    if (!code) throw new Error(`content.js: affiliate code "${a.code}" must be 4 to 20 capital letters or digits`);
    return { id: makeId(), creatorId, userId: person(a.student, "content.js: affiliates"), code, status: "ACTIVE", invitedAt: since };
  });
  if (rows.length) await db.affiliate.createMany({ data: rows });
  return rows.map((row, i) => ({ ...row, plan: content.affiliates[i] }));
}

// Who bought what. Every student buys one paid offer, then some come back for a second one, never paying twice for a
// course they already have.
function planPurchases({ students, paidOffers, count }) {
  const owned = new Map(students.map((s) => [s.id, new Set()]));
  const purchases = [];
  for (let round = 0; round < paidOffers.length && purchases.length < count; round++) {
    for (let s = 0; s < students.length && purchases.length < count; s++) {
      const have = owned.get(students[s].id);
      for (let k = 0; k < paidOffers.length; k++) {
        const offer = paidOffers[(s + round + k) % paidOffers.length];
        if (offer.courseIds.some((id) => have.has(id))) continue;
        purchases.push({ user: students[s], offer });
        offer.courseIds.forEach((id) => have.add(id));
        break;
      }
    }
  }
  return purchases;
}

// An order as checkout and the payment confirmation leave it, in test mode (no Razorpay ids).
function orderRow({ user, offer, paidAt, status = "PAID", coupon = null, affiliateId = null }) {
  const price = coupon ? priceWithCoupon(offer.priceInr, coupon) : { discountInr: 0, finalInr: offer.priceInr };
  return {
    id: makeId(),
    offerId: offer.id,
    userId: user.id,
    buyerName: user.name ?? "",
    buyerEmail: user.email,
    buyerPhone: user.phone ?? "9800000000",
    amountInr: price.finalInr,
    ...(price.finalInr > 0 ? splitAmount(price.finalInr) : { commissionInr: 0, creatorShareInr: 0 }),
    status,
    razorpayOrderId: null,
    razorpayPaymentId: null,
    couponId: coupon?.id ?? null,
    couponCode: coupon?.code ?? null,
    discountInr: price.discountInr,
    affiliateId,
    testMode: true,
    createdAt: ago(paidAt, 3 * MINUTE),
    paidAt,
  };
}

// Writes the orders, enrolments, ledger and affiliate records. Returns the orders and the enrolments made.
export async function seedSales({ creatorId, content, catalog, students, demoStudent, person, now, random }) {
  const { sales } = content;
  const since = ago(now, sales.overDays * DAY);
  const offersBySlug = new Map(catalog.offers.map((o) => [o.slug, o]));
  const offersById = new Map(catalog.offers.map((o) => [o.id, o]));
  const paidOffers = catalog.offers.filter((o) => o.type === "ONE_TIME");
  const freeOffers = catalog.offers.filter((o) => o.type === "FREE");
  const affiliates = await seedAffiliates({ creatorId, content, person, since });

  // Paid sales, oldest first, with coupons and affiliates spread through them.
  const purchases = planPurchases({ students: shuffled(students, random), paidOffers, count: sales.paidOrders });
  recentMoments({ count: purchases.length, overDays: sales.overDays, now, random }).forEach((at, i) => (purchases[i].paidAt = at));
  for (const coupon of catalog.coupons) {
    const fits = purchases.filter((p) => !p.coupon && (coupon.allOffers || coupon.offerIds.includes(p.offer.id)));
    for (const p of spreadPick(fits, coupon.uses)) p.coupon = coupon;
  }
  for (const affiliate of affiliates) {
    const fits = purchases.filter((p) => !p.affiliateId && p.offer.affiliatePercent && p.user.id !== affiliate.userId);
    for (const p of spreadPick(fits, affiliate.plan.sales ?? 0)) p.affiliateId = affiliate.id;
  }
  const orders = purchases.map(orderRow);

  // Free joins.
  if (freeOffers.length && sales.freeJoins > 0) {
    const joiners = shuffled(students, random).slice(0, sales.freeJoins);
    const times = recentMoments({ count: joiners.length, overDays: sales.overDays, now, random });
    joiners.forEach((user, i) => orders.push(orderRow({ user, offer: freeOffers[i % freeOffers.length], paidAt: times[i] })));
  }

  // The demo student's own purchases.
  const demoUser = await db.user.findUnique({ where: { id: demoStudent.id }, select: { id: true, name: true, email: true, phone: true } });
  for (const buy of content.demoStudent.buys) {
    orders.push(orderRow({ user: demoUser, offer: mustFind(offersBySlug, buy.offer, "offer"), paidAt: ago(now, buy.daysAgo * DAY) }));
  }

  // Refunds: paid, then refunded a few days later. They grant nothing any more.
  const refunds = [];
  const refunders = shuffled(students, random).slice(0, sales.refundedOrders);
  const refundTimes = recentMoments({ count: refunders.length, overDays: sales.overDays, now, random });
  refunders.forEach((user, i) => {
    const paidAt = earliest(refundTimes[i], ago(now, 4 * DAY));
    // Something they do not own through another order, where there is such an offer.
    const owns = new Set(orders.filter((o) => o.userId === user.id).flatMap((o) => offersById.get(o.offerId).courseIds));
    const offer = paidOffers.find((o) => !o.courseIds.some((id) => owns.has(id))) ?? paidOffers[i % paidOffers.length];
    const order = orderRow({ user, offer, paidAt, status: "REFUNDED" });
    orders.push(order);
    refunds.push({ order, refundedAt: later(paidAt, Math.min(3 * DAY, (now - paidAt) / 2)) });
  });
  await db.order.createMany({ data: orders });

  // Coupons count every completed purchase that used them.
  for (const coupon of catalog.coupons) {
    const used = orders.filter((o) => o.couponId === coupon.id).length;
    if (used) await db.coupon.update({ where: { id: coupon.id }, data: { usedCount: used } });
  }

  // Enrolments: one per person per published course, from the first paid order that covered it.
  const published = new Map(catalog.courses.filter((c) => c.status === "PUBLISHED").map((c) => [c.id, c]));
  const enrollments = [];
  const enrolled = new Set();
  const enrol = (userId, courseId, orderId, createdAt) => {
    const key = `${userId}:${courseId}`;
    if (enrolled.has(key) || !published.has(courseId)) return;
    enrolled.add(key);
    enrollments.push({ id: makeId(), userId, courseId, orderId, createdAt });
  };
  for (const o of [...orders].filter((o) => o.status === "PAID").sort((a, b) => a.paidAt - b.paidAt)) {
    for (const courseId of offersById.get(o.offerId).courseIds) enrol(o.userId, courseId, o.id, o.paidAt);
  }
  // The demo student sees every published course, even one their purchases above do not cover.
  for (const courseId of published.keys()) enrol(demoStudent.id, courseId, null, ago(now, 30 * DAY));
  await db.enrollment.createMany({ data: enrollments });

  // The ledger, as a confirmed payment and a refund write it.
  const ledger = [];
  for (const o of orders.filter((o) => o.creatorShareInr > 0)) {
    ledger.push({ id: makeId(), creatorId, type: "SALE", amountInr: o.creatorShareInr, orderId: o.id, availableAt: availableAtFor(o.paidAt), note: "Sale", createdAt: o.paidAt });
  }
  for (const { order, refundedAt } of refunds.filter((r) => r.order.creatorShareInr > 0)) {
    const saleAvailable = availableAtFor(order.paidAt);
    const availableAt = saleAvailable > refundedAt ? saleAvailable : refundedAt;
    ledger.push({ id: makeId(), creatorId, type: "REFUND", amountInr: -order.creatorShareInr, orderId: order.id, availableAt, note: "Refund", createdAt: refundedAt });
  }
  await db.ledgerEntry.createMany({ data: ledger });

  // Affiliates: the commission of each sale they brought, their link visits, and what the creator already paid them.
  const affiliateSales = orders
    .filter((o) => o.affiliateId && o.status === "PAID" && o.amountInr > 0)
    .map((o) => {
      const percent = offersById.get(o.offerId).affiliatePercent;
      return { id: makeId(), affiliateId: o.affiliateId, orderId: o.id, amountInr: o.amountInr, percent, commissionInr: commissionFor(o.amountInr, percent), createdAt: o.paidAt };
    });
  if (affiliateSales.length) await db.affiliateSale.createMany({ data: affiliateSales });
  const promoted = paidOffers.filter((o) => o.affiliatePercent);
  const clicks = affiliates.flatMap((a) =>
    promoted.length
      ? recentMoments({ count: a.plan.clicks ?? 0, overDays: sales.overDays, now, random }).map((at, i) => ({
          affiliateId: a.id,
          offerId: promoted[i % promoted.length].id,
          visitorKey: randomUUID(),
          day: istDay(at),
          createdAt: at,
        }))
      : []
  );
  if (clicks.length) await db.affiliateClick.createMany({ data: clicks, skipDuplicates: true });
  const payments = affiliates
    .filter((a) => a.plan.paidOut > 0)
    .map((a) => ({ id: makeId(), affiliateId: a.id, amountInr: Math.round(a.plan.paidOut * 100), note: "Paid by UPI", createdAt: ago(now, 7 * DAY) }));
  if (payments.length) await db.affiliatePayment.createMany({ data: payments });

  return { orders, enrollments };
}
