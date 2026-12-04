import { db } from "@/lib/db";
import { completePaidOrder } from "@/lib/fulfil";
import { fetchOrderPayments, orderMode, paymentsConfigured } from "@/lib/razorpay";

// A safety net for the one thing that must never go wrong: a student pays, but neither their
// browser nor Razorpay's webhook reaches us (a closed tab, an outage, a wrong webhook setup).
// The order then stays CREATED even though the money was taken.
//
// This asks Razorpay about every such order older than a few minutes and finishes the ones that
// were really paid, with the same exactly-once function the webhook uses, so running it twice
// (or while a webhook arrives) is harmless.

const GIVE_UP_AFTER_DAYS = 7;
const WAIT_MINUTES = 5;

export async function reconcileOrders({ limit = 100 } = {}) {
  // Live orders need the live keys and test orders (the demo school's) need the test keys. Orders
  // of a mode with no keys are left alone rather than asked about with the other mode's keys.
  const modes = ["live", "test"].filter((m) => paymentsConfigured(m));
  if (modes.length === 0) return { checked: 0, completed: 0, skipped: "Razorpay is not configured" };

  const now = Date.now();
  const orders = await db.order.findMany({
    where: {
      status: "CREATED",
      ...(modes.length === 1 ? { testMode: modes[0] === "test" } : {}),
      razorpayOrderId: { not: null },
      createdAt: { lt: new Date(now - WAIT_MINUTES * 60 * 1000), gte: new Date(now - GIVE_UP_AFTER_DAYS * 24 * 60 * 60 * 1000) },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true, razorpayOrderId: true, amountInr: true, testMode: true },
  });

  let completed = 0;
  const failures = [];
  for (const order of orders) {
    try {
      const payments = await fetchOrderPayments(order.razorpayOrderId, orderMode(order));
      // Only a captured payment for exactly the amount we asked for counts.
      const paid = payments.find((p) => p.status === "captured" && Number(p.amount) === order.amountInr);
      if (!paid) continue;
      const result = await completePaidOrder({ orderId: order.id, paymentId: paid.id });
      if (result.claimed) completed += 1;
    } catch (error) {
      failures.push(order.id);
      console.error("reconcile failed for order", order.id, error.message);
    }
  }
  return { checked: orders.length, completed, failed: failures.length };
}
