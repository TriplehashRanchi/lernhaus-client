import { db } from "@/lib/db";
import { completePaidOrder, refundOrder } from "@/lib/fulfil";
import { orderMode, webhookMode } from "@/lib/razorpay";
import { markCreditPaid } from "@/lib/usage-credit";

// Razorpay tells us about payments here. There is one URL for the whole platform, because every
// payment goes through the platform's Razorpay account (the demo school's test payments arrive here
// too, signed with the test secret, and only ever touch test orders). Everything below is safe to receive twice
// or out of order: the work is done by the same exactly-once functions the browser uses.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export async function POST(request) {
  // The signature is computed over the raw bytes, so read the body as text before parsing.
  const raw = await request.text();

  if (!process.env.RAZORPAY_WEBHOOK_SECRET && !process.env.RAZORPAY_TEST_WEBHOOK_SECRET) return json({ error: "webhook secret is not set" }, 400);
  // The secret that signed the call says which Razorpay account it came from.
  const mode = webhookMode(raw, request.headers.get("x-razorpay-signature"));
  if (!mode) return json({ error: "invalid signature" }, 400);

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "invalid body" }, 400);
  }

  try {
    const type = event?.event;
    const payment = event?.payload?.payment?.entity;

    if ((type === "payment.captured" || type === "order.paid") && payment?.order_id && payment?.id) {
      const order = await db.order.findUnique({
        where: { razorpayOrderId: payment.order_id },
        select: { id: true, amountInr: true, testMode: true },
      });
      // Only orders we created, for exactly the amount we asked for.
      if (!order) return json({ ok: true, ignored: "unknown order" });
      // A test payment never finishes a live order, and the other way round.
      if (orderMode(order) !== mode) return json({ ok: true, ignored: "mode mismatch" });
      if (Number(payment.amount) !== order.amountInr) {
        console.error("razorpay webhook amount mismatch", { order: order.id, expected: order.amountInr, got: payment.amount });
        return json({ ok: true, ignored: "amount mismatch" });
      }
      const result = await completePaidOrder({ orderId: order.id, paymentId: payment.id });
      return json({ ok: true, granted: result.claimed });
    }

    // Prepaid video credit: a payment link from the Usage page was paid. (Enable payment_link.paid on the webhook.)
    if (type === "payment_link.paid") {
      const link = event?.payload?.payment_link?.entity;
      if (!link?.id) return json({ ok: true, ignored: "no link" });
      const known = await db.usageCredit.findUnique({ where: { paymentLinkId: link.id }, select: { testMode: true } });
      if (!known) return json({ ok: true, ignored: "unknown link" });
      if (orderMode(known) !== mode) return json({ ok: true, ignored: "mode mismatch" });
      const result = await markCreditPaid({ paymentLinkId: link.id, paymentId: payment?.id, amountInr: Number(link.amount_paid ?? payment?.amount) });
      return json({ ok: true, credited: result.claimed });
    }

    if (type === "refund.processed" && payment?.id) {
      // A partial refund keeps access; only a full refund takes it back.
      const full = payment.refund_status === "full" || Number(payment.amount_refunded) >= Number(payment.amount);
      if (!full) return json({ ok: true, ignored: "partial refund" });
      const known = await db.order.findUnique({ where: { razorpayPaymentId: payment.id }, select: { testMode: true } });
      if (known && orderMode(known) !== mode) return json({ ok: true, ignored: "mode mismatch" });
      const result = await refundOrder({ paymentId: payment.id });
      return json({ ok: true, refunded: result.changed });
    }

    return json({ ok: true, ignored: type ?? "no event" });
  } catch (e) {
    // A 500 makes Razorpay retry later.
    console.error("razorpay webhook failed", e);
    return json({ error: "processing failed" }, 500);
  }
}
