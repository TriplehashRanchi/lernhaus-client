import { sendEmail } from "@/lib/email";
import { accessEmail } from "@/lib/email-templates";
import { formatInr } from "@/lib/money";

const when = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

// Receipt and "log in to start learning" email after a purchase or a free registration.
// Called once per order, at the moment access is granted. Best effort: it never throws, so a
// broken mail server can never undo or block a purchase.
export async function sendAccessEmail({ order, offerTitle, creatorName }) {
  try {
    const paid = order.amountInr > 0;
    const loginUrl = `${siteUrl()}/login?${new URLSearchParams({ next: "/learn", email: order.buyerEmail })}`;
    const message = accessEmail({
      name: order.buyerName,
      offerTitle,
      creatorName,
      amountLabel: paid ? formatInr(order.amountInr) : "Free",
      paid,
      when: when.format(order.paidAt ?? order.createdAt),
      reference: order.razorpayPaymentId ?? order.id,
      loginUrl,
    });
    const result = await sendEmail({ to: order.buyerEmail, ...message });
    return result.ok;
  } catch (e) {
    console.error("sendAccessEmail failed", e?.message ?? e);
    return false;
  }
}
