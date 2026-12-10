import { refundOrder } from "@/lib/fulfil";
import { orderMode, refundRazorpayPayment } from "@/lib/razorpay";

// Refunds a paid order in full through Razorpay, then updates our records straight away: the order
// becomes Refunded and the buyer loses the access that order gave (on the marketplace the creator's
// share is also taken back). Razorpay's refund.processed webhook arrives later and finds nothing left
// to do. The caller checks who is allowed to refund this order.
export async function refundPaid(order, { reason }) {
  if (!order) return { error: "Order not found." };
  if (order.status !== "PAID" || order.amountInr <= 0 || !order.razorpayPaymentId) return { error: "Only a paid order can be refunded." };
  try {
    await refundRazorpayPayment(order.razorpayPaymentId, { notes: { orderId: order.id, reason }, mode: orderMode(order) });
  } catch (e) {
    const code = e?.error?.description ?? e?.message ?? "";
    console.error("refund failed", code);
    // "already refunded" means Razorpay has done it; carry on and update our side.
    if (!/refund/i.test(String(code)) || !/already|fully/i.test(String(code))) {
      return { error: `Razorpay could not refund this payment${code ? `: ${code}` : "."}` };
    }
  }
  await refundOrder({ paymentId: order.razorpayPaymentId });
  return { ok: true };
}
