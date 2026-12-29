import { db } from "@/lib/db";
import { claimSend, finishSend, getTemplate } from "@/lib/automations";
import { courseNames, renderAutomation } from "@/lib/automation-render";
import { sendEmail } from "@/lib/email";
import { accessEmail } from "@/lib/email-templates";
import { formatInr } from "@/lib/money";
import { siteUrl } from "@/lib/site-url";
import { sendPurchaseWhatsapp } from "@/lib/whatsapp";

const when = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

// The creator's own purchase confirmation, when they have switched it on; otherwise null.
async function creatorsVersion({ order, offerTitle, amountLabel, reference, loginUrl }) {
  const offer = await db.offer.findUnique({
    where: { id: order.offerId },
    select: {
      creator: { select: { id: true, displayName: true, emailSettings: true } },
      items: { orderBy: { position: "asc" }, select: { course: { select: { title: true } } } },
    },
  });
  const creator = offer?.creator;
  if (!creator) return null;
  const template = await getTemplate(creator.id, "PURCHASE_CONFIRMATION");
  if (!template.enabled) return null;
  const from = creator.emailSettings?.fromName || creator.displayName;
  const message = renderAutomation({
    template,
    from,
    vars: {
      name: String(order.buyerName ?? "").trim().split(/\s+/)[0] || "there",
      email: order.buyerEmail,
      phone: order.buyerPhone,
      course: courseNames(offer.items.map((i) => i.course.title), offerTitle),
      offer: offerTitle,
      creator: creator.displayName,
      amount: amountLabel,
      link: loginUrl,
    },
    // The receipt and the way in are always there, whatever the creator wrote.
    receipt: [
      ["Offer", offerTitle],
      ["Amount", amountLabel],
      ["Date", when.format(order.paidAt ?? order.createdAt)],
      ["Reference", reference],
    ],
  });
  return { creatorId: creator.id, message: { ...message, fromName: from, replyTo: creator.emailSettings?.replyTo ?? undefined } };
}

// Receipt and "log in to start learning" email after a purchase or a free registration, and the same news on
// WhatsApp when the school has switched that on. Called once per order, at the moment access is granted.
// Best effort: it never throws, so a broken mail server (or WhatsApp) can never undo or block a purchase.
// hasCourses: false for a payment page (an offer with no courses), whose receipt has no "start learning" button.
export async function sendAccessEmail({ order, offerTitle, creatorName, hasCourses = true }) {
  const ok = await sendReceipt({ order, offerTitle, creatorName, hasCourses });
  // Apart from the email: neither one can stop the other. It never throws.
  await sendPurchaseWhatsapp({ order, offerTitle });
  return ok;
}

async function sendReceipt({ order, offerTitle, creatorName, hasCourses }) {
  try {
    const paid = order.amountInr > 0;
    const loginUrl = `${siteUrl()}/login?${new URLSearchParams({ next: "/learn", email: order.buyerEmail })}`;
    const amountLabel = paid ? formatInr(order.amountInr) : "Free";
    const reference = order.razorpayPaymentId ?? order.id;

    // A problem with the creator's version must never cost the buyer their receipt.
    const custom = await creatorsVersion({ order, offerTitle, amountLabel, reference, loginUrl }).catch((e) => {
      console.error("custom purchase email failed", e?.message ?? e);
      return null;
    });
    const standard = () => accessEmail({ name: order.buyerName, offerTitle, creatorName, amountLabel, paid, when: when.format(order.paidAt ?? order.createdAt), reference, loginUrl: hasCourses ? loginUrl : null });

    // The school that is billed for this email. Not knowing it must not stop the receipt either.
    const offer = await db.offer.findUnique({ where: { id: order.offerId }, select: { creatorId: true } }).catch(() => null);

    const result = await sendEmail({ to: order.buyerEmail, ...(custom ? custom.message : standard()), creatorId: offer?.creatorId });
    // Counted on the Automations page when it was the creator's own version.
    if (custom && (await claimSend(custom.creatorId, "PURCHASE_CONFIRMATION", order.id))) {
      await finishSend("PURCHASE_CONFIRMATION", order.id, result.ok);
    }
    return result.ok;
  } catch (e) {
    console.error("sendAccessEmail failed", e?.message ?? e);
    return false;
  }
}
