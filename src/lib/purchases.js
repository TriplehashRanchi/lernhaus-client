import { db } from "@/lib/db";

// A student's purchase history: every order they paid for (free ones too) and any that were refunded, newest
// first. Orders that were started but never paid, or whose payment failed, are left out. Amounts are in paise.
export async function listPurchases(userId) {
  const orders = await db.order.findMany({
    where: { userId, status: { in: ["PAID", "REFUNDED"] } },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
    take: 200,
    select: {
      id: true,
      status: true,
      amountInr: true,
      discountInr: true,
      couponCode: true,
      razorpayPaymentId: true,
      createdAt: true,
      paidAt: true,
      offer: {
        select: {
          title: true,
          coverUrl: true,
          creator: { select: { displayName: true } },
          items: { orderBy: { position: "asc" }, select: { course: { select: { id: true, title: true } } } },
        },
      },
    },
  });
  return orders.map((o) => ({
    id: o.id,
    status: o.status,
    title: o.offer.title,
    coverUrl: o.offer.coverUrl ?? null,
    coach: o.offer.creator.displayName,
    courses: o.offer.items.map((i) => i.course),
    amountInr: o.amountInr,
    discountInr: o.discountInr,
    couponCode: o.couponCode ?? null,
    paymentId: o.razorpayPaymentId ?? null,
    date: o.paidAt ?? o.createdAt,
  }));
}
