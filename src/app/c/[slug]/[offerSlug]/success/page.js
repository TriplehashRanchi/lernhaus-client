import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { db } from "@/lib/db";
import { dynamicRequest } from "@/lib/public";
import { createClient } from "@/lib/supabase/server";
import { verifyReceipt } from "@/lib/receipt";
import { formatInr } from "@/lib/money";
import { CopyButton } from "@/components/public/copy-button";
import { CustomScript } from "@/components/public/custom-script";
import { AutoRedirect } from "@/components/public/auto-redirect";
import { redirectTarget } from "@/lib/offers";
import Loading from "./loading";

export const metadata = { title: "Confirmation", robots: { index: false, follow: false } };

const when = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

// The receipt is private: it shows the buyer's details. It opens for the signed-in owner of the
// order, or for the browser that just made the purchase (a signed link that expires in an hour).
async function load({ slug, offerSlug, orderId, token }) {
  await dynamicRequest();
  if (!orderId) return null;
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { offer: { include: { creator: { select: { slug: true, displayName: true, isDemo: true } }, _count: { select: { items: true } } } } },
  });
  if (!order || order.status !== "PAID") return null;
  if (order.offer.slug !== offerSlug || order.offer.creator.slug !== slug) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isOwner = Boolean(user && order.userId === user.id);
  if (!isOwner && !verifyReceipt(order.id, token)) return null;

  // Just bought (so a receipt opened again later does not send the buyer away).
  const fresh = Date.now() - (order.paidAt ?? order.createdAt).getTime() < 10 * 60 * 1000;
  return { order, offer: order.offer, creator: order.offer.creator, signedIn: isOwner, fresh };
}

async function Receipt({ params, searchParams }) {
  const { slug, offerSlug } = await params;
  const sp = await searchParams;
  const data = await load({
    slug,
    offerSlug,
    orderId: typeof sp.order === "string" ? sp.order : "",
    token: typeof sp.t === "string" ? sp.t : "",
  });
  if (!data) notFound();
  const { order, offer, creator, signedIn, fresh } = data;

  const paid = order.amountInr > 0;
  const transactionId = order.razorpayPaymentId ?? order.id;
  const shownId = transactionId.length > 22 ? `${transactionId.slice(0, 20)}…` : transactionId;
  const phone = order.buyerPhone.replace(/^\+91/, "");
  // The creator's own page, when they chose one with a wait: only right after the purchase, never when the receipt is opened again later.
  const onward = offer.redirectUrl && offer.redirectDelaySec > 0 && fresh ? redirectTarget({ redirectUrl: offer.redirectUrl, order, status: paid ? "paid" : "registered" }) : null;

  return (
    <div className="min-h-screen bg-background">
      {!creator.isDemo && offer.customScript && <CustomScript snippet={offer.customScript} id={`receipt-${offer.id}`} />}
      <main className="mx-auto min-h-screen max-w-[34rem] bg-slate-100 pb-10">
        <header className="bg-green-600 px-6 pb-16 pt-10 text-center text-white">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white">
            <Check className="h-9 w-9" strokeWidth={3} aria-hidden />
          </span>
          <h1 className="mt-6 text-2xl font-semibold">{paid ? "Payment Successful" : "Registration Successful"}</h1>
          <p className="mt-2 text-4xl font-semibold tracking-tight">{formatInr(order.amountInr)}</p>
        </header>

        <div className="-mt-8 px-5">
          {onward && <AutoRedirect url={onward} seconds={offer.redirectDelaySec} />}
          <div aria-hidden className="zigzag-top" />
          <section aria-label="Receipt" className="rounded-b-xl bg-background px-5 pb-5 pt-2 shadow-sm">
            <div className="border-b border-border pb-4">
              <p className="text-sm text-muted-foreground">Transaction ID</p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="font-mono text-lg font-medium" title={transactionId}>
                  {shownId}
                </p>
                <CopyButton value={transactionId} label="Copy transaction ID" />
              </div>
            </div>
            <div className="pt-4">
              <p className="text-sm text-muted-foreground">Service</p>
              <p className="mt-1 break-words text-lg font-medium">1. {offer.title}</p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">{paid ? "Payment Method" : "Registration Method"}</p>
                <p className="mt-1 text-base font-medium">{paid ? "Online Payment" : "Free Registration"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{paid ? "Payment Time" : "Registration Time"}</p>
                <p className="mt-1 text-base font-medium">{when.format(order.paidAt ?? order.createdAt)}</p>
              </div>
            </div>
          </section>
        </div>

        <div className="mt-4 space-y-4 px-5">
          {offer.successMessage && (
            <section aria-label={`Message from ${creator.displayName}`} className="rounded-2xl bg-background p-5 shadow-sm">
              <p className="text-sm text-muted-foreground">Message from {creator.displayName}</p>
              <p className="mt-1 whitespace-pre-line break-words">{offer.successMessage}</p>
            </section>
          )}

          <section aria-label="Billing details" className="rounded-2xl bg-background p-5 shadow-sm">
            <p className="text-sm text-muted-foreground">Billing Details</p>
            <p className="mt-1 text-lg font-semibold">{order.buyerName}</p>
            <p className="mt-1 break-all">{order.buyerEmail}</p>
            <p className="mt-0.5">{phone}</p>
          </section>

          {/* The creator's own button (text and link) replaces ours; "Hide button" shows none. A payment page (no courses) has nothing to learn, so no "Start learning". */}
          {offer.buttonHidden ? null : offer.buttonText && offer.buttonUrl ? (
            <a href={offer.buttonUrl} target="_blank" rel="noopener noreferrer" className="flex h-14 w-full items-center justify-center rounded-lg bg-primary text-lg font-semibold text-white shadow-sm hover:bg-brand-700">
              {offer.buttonText}
            </a>
          ) : offer._count.items === 0 ? null : signedIn ? (
            // A plain link, so the next page is loaded fresh with the session.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/learn" className="flex h-14 w-full items-center justify-center rounded-lg bg-primary text-lg font-semibold text-white shadow-sm hover:bg-brand-700">
              Start learning
            </a>
          ) : (
            <>
              <p className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-slate-800">
                Tap Start learning, then Send code. We email a code to <span className="font-medium">{order.buyerEmail}</span> to confirm it is you. There is no password. Your purchase is already on your account.
              </p>
              <a href={`/login?${new URLSearchParams({ next: "/learn", email: order.buyerEmail })}`} className="flex h-14 w-full items-center justify-center rounded-lg bg-primary text-lg font-semibold text-white shadow-sm hover:bg-brand-700">
                Start learning
              </a>
            </>
          )}
          <p className="text-center text-xs text-muted-foreground">
            <Link href={`/c/${creator.slug}/${offer.slug}`} className="hover:underline">
              Back to {offer.title}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function SuccessPage({ params, searchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <Receipt params={params} searchParams={searchParams} />
    </Suspense>
  );
}
