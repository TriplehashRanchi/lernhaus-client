import { db } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { completePaidOrder, refundOrder } from "@/lib/fulfil";
import { verifyWebhookSignature } from "@/lib/razorpay";

// Razorpay tells us about payments here, one URL per creator because each creator has their
// own Razorpay account and their own webhook secret. Everything below is safe to receive twice
// or out of order: the work is done by the same exactly-once functions the browser uses.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export async function POST(request, { params }) {
  const { creatorId } = await params;
  // The signature is computed over the raw bytes, so read the body as text before parsing.
  const raw = await request.text();

  const creator = await db.creator.findUnique({
    where: { id: String(creatorId) },
    select: { id: true, razorpayWebhookSecret: true },
  });
  if (!creator) return json({ error: "unknown creator" }, 404);
  if (!creator.razorpayWebhookSecret) return json({ error: "webhook secret is not set for this creator" }, 400);

  let valid = false;
  try {
    valid = verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"), decrypt(creator.razorpayWebhookSecret));
  } catch {
    valid = false;
  }
  if (!valid) return json({ error: "invalid signature" }, 400);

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
        select: { id: true, amountInr: true, offer: { select: { creatorId: true } } },
      });
      // Only orders that belong to this creator, for exactly the amount we asked for.
      if (!order || order.offer.creatorId !== creator.id) return json({ ok: true, ignored: "unknown order" });
      if (Number(payment.amount) !== order.amountInr) {
        console.error("razorpay webhook amount mismatch", { order: order.id, expected: order.amountInr, got: payment.amount });
        return json({ ok: true, ignored: "amount mismatch" });
      }
      const result = await completePaidOrder({ orderId: order.id, paymentId: payment.id });
      return json({ ok: true, granted: result.claimed });
    }

    if (type === "refund.processed" && payment?.id) {
      // A partial refund keeps access; only a full refund takes it back.
      const full = payment.refund_status === "full" || Number(payment.amount_refunded) >= Number(payment.amount);
      if (!full) return json({ ok: true, ignored: "partial refund" });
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
