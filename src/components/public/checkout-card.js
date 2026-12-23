"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { CheckCircle2, ChevronDown, TicketPercent, X } from "lucide-react";
import { confirmPayment, previewCoupon, startCheckout } from "@/app/c/actions";
import { IndiaFlag } from "@/components/icons/india-flag";
import { Spinner } from "@/components/ui/spinner";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { site } from "@/lib/site";

// Razorpay's payment window is loaded from Razorpay only when a buyer is about to pay.
function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the payment window. Check your connection and try again."));
    document.body.appendChild(script);
  });
}

// Shown only when the buyer already had everything in the offer, so there is no new receipt.
function AlreadyOwned({ result }) {
  const signedIn = result.mode === "signed-in" || result.mode === "new-account";
  return (
    <section id="checkout" aria-label="Checkout complete" className="rounded-2xl border border-border bg-background p-6 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 text-green-600" aria-hidden />
      <h2 className="mt-3 text-2xl font-semibold">You already have access</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {signedIn ? (
          <>You already own {result.offerTitle}. You have not been charged again.</>
        ) : (
          <>
            <span className="font-medium text-foreground">{result.email}</span> already has access to{" "}
            <span className="font-medium text-foreground">{result.offerTitle}</span>. Log in to start learning.
          </>
        )}
      </p>
      <div className="mt-6">
        {signedIn ? (
          // A plain link, so the next page is loaded fresh with the session.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/learn" className="flex h-12 w-full items-center justify-center rounded-lg bg-primary text-base font-semibold text-white hover:bg-brand-700">
            Start learning
          </a>
        ) : (
          <a href={`/login?${new URLSearchParams({ next: "/learn", email: result.email })}`} className="flex h-12 w-full items-center justify-center rounded-lg bg-primary text-base font-semibold text-white hover:bg-brand-700">
            Log in to start learning
          </a>
        )}
      </div>
    </section>
  );
}

// The right-hand panel of the offer page: who is buying, what it costs, and the pay button.
// The form reads its values from the DOM at submit time, so text typed before the page finished
// loading is never lost.
export function CheckoutCard({ offerId, title, type, priceInr, compareAtPriceInr, viewer, disabledReason, demo = false, customFields = [], askWhatsapp = false }) {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();
  // idle | paying (Razorpay window open) | confirming (checking the payment) | redirecting
  const [phase, setPhase] = useState("idle");
  const [unconfirmed, setUnconfirmed] = useState(null);
  // Coupon: the box is shown on request; "applied" is the server's preview of the new price.
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [applied, setApplied] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [applying, setApplying] = useState(false);
  const free = type === "FREE";
  const payable = applied ? applied.finalInr : priceInr;
  const showCompare = !free && compareAtPriceInr != null && compareAtPriceInr > priceInr;
  const phoneDigits = viewer?.phone ? viewer.phone.replace(/^\+91/, "") : "";
  const busy = pending || phase !== "idle";

  // The phone app opens this page with the student's name, email and phone in the address (?name=&email=&phone=), as
  // it cannot share its sign-in with the browser. They fill the empty boxes (the buyer can still change them), and are
  // then taken out of the address so they are not kept in a link that gets shared.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const given = {
      "buyer-name": params.get("name"),
      "buyer-email": params.get("email"),
      "buyer-phone": params.get("phone")?.replace(/\D/g, "").slice(-10),
    };
    if (!Object.values(given).some(Boolean)) return;
    for (const [id, value] of Object.entries(given)) {
      const box = document.getElementById(id);
      if (box && value && !box.value) box.value = value.slice(0, 200);
    }
    ["name", "email", "phone"].forEach((k) => params.delete(k));
    const rest = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  }, []);

  // Remember a UTM link when the buyer lands with one, in case the address changes before they pay.
  useEffect(() => {
    if (window.location.search.includes("utm_")) sessionStorage.setItem(`utm:${offerId}`, window.location.href);
  }, [offerId]);

  // A successful purchase has a receipt page. Load it fresh so it sees the new session.
  function goToReceipt(out) {
    setPhase("redirecting");
    window.location.assign(out.redirect);
  }

  function handleResult(out, email) {
    if (out?.ok && out.redirect) return goToReceipt(out);
    if (out?.ok) setResult({ ...out, email });
  }

  async function confirm(response, email) {
    setPhase("confirming");
    setNotice("");
    try {
      const out = await confirmPayment(response);
      if (out?.ok) {
        setUnconfirmed(null);
        handleResult(out, email);
        return;
      }
      // Money may have been taken, so keep what we need to try again. Never ask them to pay twice.
      setUnconfirmed({ response, email });
      setNotice(out?.error ?? "We could not confirm your payment yet.");
    } catch {
      setUnconfirmed({ response, email });
      setNotice("We could not reach the server to confirm your payment. Please do not pay again. Try confirming again in a moment.");
    }
    setPhase("idle");
  }

  async function pay(payment, email) {
    try {
      await loadRazorpay();
    } catch (err) {
      setNotice(err.message);
      return;
    }
    setPhase("paying");
    const checkout = new window.Razorpay({
      key: payment.keyId,
      amount: payment.amount,
      currency: payment.currency,
      name: payment.name,
      description: payment.description,
      order_id: payment.orderId,
      prefill: payment.prefill,
      theme: { color: site.colors[600] },
      handler: (r) =>
        confirm(
          { razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature },
          email
        ),
      modal: {
        ondismiss: () => {
          setPhase((p) => (p === "paying" ? "idle" : p));
          setNotice((n) => n || "The payment window was closed before the payment finished. You can try again.");
        },
      },
    });
    checkout.on("payment.failed", (resp) => {
      setNotice(resp?.error?.description ? `Payment failed: ${resp.error.description}` : "The payment failed. Please try again.");
    });
    checkout.open();
  }

  async function applyCode() {
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Enter a coupon code.");
      return;
    }
    setApplying(true);
    setCouponError("");
    try {
      const res = await previewCoupon(offerId, code);
      if (res?.ok) {
        setApplied(res);
        setCouponInput(res.code);
      } else {
        setApplied(null);
        setCouponError(res?.error ?? "This coupon code is not valid.");
      }
    } catch {
      setCouponError("Network problem. Please try again.");
    } finally {
      setApplying(false);
    }
  }

  function removeCoupon() {
    setApplied(null);
    setCouponInput("");
    setCouponError("");
  }

  function submit(e) {
    e.preventDefault();
    setNotice("");
    const fd = new FormData(e.currentTarget);
    const values = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      coupon: applied?.code ?? "",
      // The link the buyer came in through, when it carried UTM tags (kept from the first visit in this tab).
      utm: window.location.search.includes("utm_") ? window.location.href : sessionStorage.getItem(`utm:${offerId}`) ?? "",
      answers: Object.fromEntries(customFields.map((f) => [f.id, String(fd.get(`cf_${f.id}`) ?? "")])),
      whatsapp: fd.get("whatsapp") === "on",
    };
    const checks = {
      name: nameSchema.safeParse(values.name),
      email: emailSchema.safeParse(values.email),
      phone: phoneSchema.safeParse(values.phone),
    };
    const next = {};
    for (const [k, r] of Object.entries(checks)) if (!r.success) next[k] = r.error.issues[0].message;
    for (const f of customFields) if (!f.optional && !values.answers[f.id].trim()) next[f.id] = `${f.title}: this field is required`;
    setErrors(next);
    if (Object.keys(next).length) return;

    startTransition(async () => {
      try {
        const res = await startCheckout(offerId, values);
        if (res?.fieldErrors?.coupon) {
          // The coupon stopped working (expired, used up) since it was applied.
          setApplied(null);
          setCouponOpen(true);
          setCouponError(res.fieldErrors.coupon);
        }
        if (res?.fieldErrors) {
          const { coupon: _coupon, ...rest } = res.fieldErrors;
          setErrors(rest);
        }
        if (res?.payment) await pay(res.payment, checks.email.data);
        else if (res?.ok) handleResult(res, checks.email.data);
        else if (res?.error) setNotice(res.error);
      } catch {
        setNotice("Network problem. Please try again.");
      }
    });
  }

  if (result) return <AlreadyOwned result={result} />;

  const rowInput =
    "block h-14 w-full bg-slate-50 px-4 text-base outline-none placeholder:text-slate-500 focus:bg-background aria-invalid:bg-red-50";
  const messages = Object.values(errors).filter(Boolean);

  return (
    <section id="checkout" aria-label="Checkout">
      <h2 className="text-2xl font-semibold tracking-tight">{free ? "Get access" : "Payment details"}</h2>
      <p className="mt-1 text-base text-muted-foreground">
        {free ? "Enter your details to get access." : "Complete your purchase by providing your payment details."}
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-5">
        <div className="rounded-xl border border-border bg-background p-4">
          <h3 className="mb-3 text-lg font-semibold">Billing information</h3>
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            <div>
              <label htmlFor="buyer-name" className="sr-only">
                Full name
              </label>
              <input
                id="buyer-name"
                name="name"
                autoComplete="name"
                placeholder="Full name"
                defaultValue={viewer?.name ?? ""}
                aria-invalid={Boolean(errors.name)}
                className={rowInput}
              />
            </div>
            <div>
              <label htmlFor="buyer-email" className="sr-only">
                Email address
              </label>
              <input
                id="buyer-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Email address"
                defaultValue={viewer?.email ?? ""}
                aria-invalid={Boolean(errors.email)}
                className={rowInput}
              />
            </div>
            <div className="flex">
              <span className="flex shrink-0 items-center gap-2 border-r border-border bg-slate-100 px-4 text-base">
                <IndiaFlag title="India" className="h-4 w-6" />
                +91
                <ChevronDown className="h-4 w-4 text-slate-600" aria-hidden />
              </span>
              <label htmlFor="buyer-phone" className="sr-only">
                Phone number
              </label>
              <input
                id="buyer-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Phone number"
                defaultValue={phoneDigits}
                aria-invalid={Boolean(errors.phone)}
                className={cn(rowInput, "min-w-0 flex-1")}
              />
            </div>
            {customFields.map((f) => (
              <div key={f.id}>
                <label htmlFor={`buyer-cf-${f.id}`} className="sr-only">
                  {f.title}
                </label>
                {f.type === "dropdown" ? (
                  <select id={`buyer-cf-${f.id}`} name={`cf_${f.id}`} defaultValue="" aria-invalid={Boolean(errors[f.id])} className={rowInput}>
                    <option value="">{f.optional ? `${f.title} (optional)` : f.title}</option>
                    {(f.options ?? []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`buyer-cf-${f.id}`}
                    name={`cf_${f.id}`}
                    placeholder={f.optional ? `${f.title} (optional)` : f.title}
                    title={f.help || undefined}
                    maxLength={300}
                    autoComplete="off"
                    aria-invalid={Boolean(errors[f.id])}
                    className={rowInput}
                  />
                )}
                {f.help && <p className="px-4 pb-2 text-xs text-muted-foreground">{f.help}</p>}
              </div>
            ))}
          </div>
          {/* Never ticked in advance: WhatsApp needs people to agree themselves. */}
          {askWhatsapp && (
            <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
              <input type="checkbox" name="whatsapp" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
              Send me course updates and offers on WhatsApp
            </label>
          )}
          {messages.length > 0 && (
            <ul className="mt-3 space-y-1">
              {messages.map((m) => (
                <li key={m} role="alert" className="text-sm text-red-600">
                  {m}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Receipt-style summary */}
        <div>
          <div aria-hidden className="zigzag-top" />
          <div className="bg-background px-5 pb-5 pt-1 text-sm">
            <h3 className="text-xl font-semibold">Service</h3>
            <div className="mt-3 flex items-start justify-between gap-4">
              <span className="min-w-0 break-words text-muted-foreground">1 × {title}</span>
              <span className="shrink-0 text-right">
                {showCompare && <span className="mr-2 text-muted-foreground line-through">{formatInr(compareAtPriceInr)}</span>}
                <span className="font-medium">{free ? "Free" : formatInr(priceInr)}</span>
              </span>
            </div>
            {!free && (
              <div className="mt-4">
                {applied ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-green-50 px-3 py-2.5 text-green-800">
                    <span className="flex min-w-0 items-center gap-2">
                      <TicketPercent className="h-4 w-4 shrink-0" aria-hidden />
                      <span className="truncate">
                        <span className="font-semibold">{applied.code}</span> applied · {applied.label}
                      </span>
                    </span>
                    <button type="button" onClick={removeCoupon} disabled={busy} aria-label="Remove coupon" className="rounded-md p-1 hover:bg-green-100">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                ) : couponOpen ? (
                  <div>
                    <div className="flex gap-2">
                      <label htmlFor="coupon-code" className="sr-only">
                        Coupon code
                      </label>
                      <input
                        id="coupon-code"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          setCouponError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            applyCode();
                          }
                        }}
                        placeholder="Enter coupon code"
                        autoComplete="off"
                        maxLength={20}
                        aria-invalid={Boolean(couponError)}
                        className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm uppercase outline-none placeholder:normal-case focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive"
                      />
                      <button
                        type="button"
                        onClick={applyCode}
                        disabled={applying || busy || !hydrated}
                        className="h-11 shrink-0 rounded-lg border border-brand-600 px-4 text-sm font-semibold text-brand-700 hover:bg-muted disabled:opacity-60"
                      >
                        {applying ? "Checking…" : "Apply"}
                      </button>
                    </div>
                    {couponError && (
                      <p role="alert" className="mt-1.5 text-sm text-red-600">
                        {couponError}
                      </p>
                    )}
                  </div>
                ) : (
                  <button type="button" onClick={() => setCouponOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
                    <TicketPercent className="h-4 w-4" aria-hidden /> Have a coupon code?
                  </button>
                )}
              </div>
            )}
            {applied && (
              <div className="mt-3 flex items-center justify-between gap-4 text-green-700">
                <span>Coupon discount</span>
                <span className="font-medium">− {formatInr(applied.discountInr)}</span>
              </div>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-dashed border-border pt-4 text-base font-semibold">
              <span>Amount to be paid :</span>
              <span>{free ? "₹0" : formatInr(payable)}</span>
            </div>
          </div>
        </div>

        {disabledReason && (
          <p role="note" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {disabledReason}
          </p>
        )}
        {unconfirmed && phase === "idle" && (
          <button
            type="button"
            onClick={() => confirm(unconfirmed.response, unconfirmed.email)}
            className="h-11 w-full rounded-lg border border-border bg-background text-sm font-semibold hover:bg-muted"
          >
            Try confirming my payment again
          </button>
        )}
        {notice && (
          <p role="alert" className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-slate-800">
            {notice}
          </p>
        )}

        {demo && !free && (
          <p role="note" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This is a shared demo. Use made-up details and Razorpay&apos;s test card 4111 1111 1111 1111 (any future date, any CVV).
          </p>
        )}
        <button
          type="submit"
          disabled={busy || !hydrated || Boolean(disabledReason)}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-lg font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy && <Spinner size={20} label="" className="text-white" />}
          {phase === "redirecting"
            ? "Opening your receipt…"
            : phase === "confirming"
              ? "Confirming your payment…"
              : phase === "paying"
                ? "Complete the payment…"
                : pending
                  ? "Please wait…"
                  : free
                    ? "Get access"
                    : payable === 0
                      ? "Get access"
                      : `Proceed to pay ${formatInr(payable)}`}
        </button>
        {!free && (
          <p className="text-center text-xs text-muted-foreground">
            Secure payment by Razorpay · UPI · Cards · Net banking · Wallets
          </p>
        )}
      </form>
    </section>
  );
}
