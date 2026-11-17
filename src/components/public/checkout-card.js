"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { confirmPayment, startCheckout } from "@/app/c/actions";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { IndiaFlag } from "@/components/icons/india-flag";
import { Spinner } from "@/components/ui/spinner";
import { checkPassword, emailSchema, nameSchema, phoneSchema } from "@/lib/validation";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

const inputBase =
  "w-full rounded-lg border border-border bg-background px-3.5 py-3 text-base outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-invalid:border-red-500";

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

// After a successful checkout: what happened, and what to do next.
function SuccessPanel({ result }) {
  const { mode, already, message, offerTitle, email } = result;
  const signedIn = mode === "new-account" || mode === "signed-in";
  const heading = already ? "You already have access" : mode === "login-required" ? "Access added" : "You're in!";
  return (
    <section id="checkout" aria-label="Checkout complete" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex flex-col items-center text-center">
        <CheckCircle2 className="h-14 w-14 text-green-600" aria-hidden />
        <h2 className="mt-3 text-2xl font-semibold">{heading}</h2>
        {message && !already && <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">{message}</p>}
        {signedIn && !message && !already && (
          <p className="mt-2 text-sm text-muted-foreground">{offerTitle} is ready in your account.</p>
        )}
        {mode === "login-required" && (
          <p className="mt-2 text-sm text-muted-foreground">
            {already ? "This email already has access to" : "This email already has an account, so we added"}{" "}
            <span className="font-medium text-foreground">{offerTitle}</span>
            {already ? "." : " to it."} Log in with <span className="font-medium text-foreground">{email}</span> to start
            learning.
          </p>
        )}
        {mode === "new-account" && (
          <p className="mt-2 text-sm text-muted-foreground">
            We created your account with <span className="font-medium text-foreground">{email}</span>.
          </p>
        )}
      </div>

      {mode === "new-account" && <SetPassword email={email} />}

      <div className="mt-6">
        {signedIn ? (
          // A plain link, so the next page is loaded fresh with the new session.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/learn" className="flex h-12 w-full items-center justify-center rounded-lg bg-brand-600 text-base font-semibold text-white hover:bg-brand-700">
            Start learning
          </a>
        ) : (
          <a href="/login?next=%2Flearn" className="flex h-12 w-full items-center justify-center rounded-lg bg-brand-600 text-base font-semibold text-white hover:bg-brand-700">
            Log in to start learning
          </a>
        )}
      </div>
    </section>
  );
}

// A guest account has no password yet. This lets the buyer choose one (they can skip it and
// use the login link we will email later).
function SetPassword({ email }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const strength = checkPassword(password, { email });

  async function save(e) {
    e.preventDefault();
    setError("");
    if (!strength.ok) {
      setError(strength.message);
      return;
    }
    setBusy(true);
    const { error: err } = await createClient().auth.updateUser({ password, data: { guest_checkout: false } });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSaved(true);
    toast.success("Password saved");
  }

  if (saved) {
    return <p className="mt-5 rounded-lg bg-green-50 px-3 py-2 text-center text-sm text-green-800">Password saved. You can log in with {email} any time.</p>;
  }
  return (
    <form onSubmit={save} className="mt-5 rounded-xl border border-border bg-background p-4">
      <label htmlFor="new-password" className="text-sm font-medium">
        Set a password (optional)
      </label>
      <p className="mt-0.5 text-xs text-muted-foreground">So you can log in again later with your email.</p>
      <div className="mt-2 flex gap-2">
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(error)}
          className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-base outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-invalid:border-red-500"
        />
        <button type="submit" disabled={busy || !password} className="h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
}

// Right column of the offer page: who is buying, what it costs, and the pay button.
// The form reads its values from the DOM at submit time, so text typed before the page finished
// loading is never lost.
export function CheckoutCard({ offerId, title, type, priceInr, compareAtPriceInr, viewer, disabledReason }) {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);
  const [pending, startTransition] = useTransition();
  // idle | paying (Razorpay window open) | confirming (checking the payment with our server)
  const [phase, setPhase] = useState("idle");
  const [unconfirmed, setUnconfirmed] = useState(null);
  const free = type === "FREE";
  const showCompare = !free && compareAtPriceInr != null && compareAtPriceInr > priceInr;
  const phoneDigits = viewer?.phone ? viewer.phone.replace(/^\+91/, "") : "";

  async function confirm(response, email) {
    setPhase("confirming");
    setNotice("");
    try {
      const out = await confirmPayment(response);
      if (out?.ok) {
        setUnconfirmed(null);
        setResult({ ...out, email });
      } else {
        // Money may have been taken, so keep what we need to try again. Never ask them to pay twice.
        setUnconfirmed({ response, email });
        setNotice(out?.error ?? "We could not confirm your payment yet.");
      }
    } catch {
      setUnconfirmed({ response, email });
      setNotice("We could not reach the server to confirm your payment. Please do not pay again. Try confirming again in a moment.");
    } finally {
      setPhase("idle");
    }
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
      theme: { color: "#4f46e5" },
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

  function submit(e) {
    e.preventDefault();
    setNotice("");
    const fd = new FormData(e.currentTarget);
    const values = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
    };
    const checks = {
      name: nameSchema.safeParse(values.name),
      email: emailSchema.safeParse(values.email),
      phone: phoneSchema.safeParse(values.phone),
    };
    const next = {};
    for (const [k, r] of Object.entries(checks)) if (!r.success) next[k] = r.error.issues[0].message;
    setErrors(next);
    if (Object.keys(next).length) return;

    startTransition(async () => {
      try {
        const res = await startCheckout(offerId, values);
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        if (res?.payment) await pay(res.payment, checks.email.data);
        else if (res?.ok) setResult({ ...res, email: checks.email.data });
        else if (res?.error) setNotice(res.error);
      } catch {
        setNotice("Network problem. Please try again.");
      }
    });
  }

  const field = (id, label, input, error) => (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="mt-1.5">{input}</div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );

  if (result) return <SuccessPanel result={result} />;

  return (
    <section id="checkout" aria-label="Checkout" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-xl font-semibold">{free ? "Get access" : "Payment details"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {free ? "Enter your details to get access." : "Complete your purchase by providing your details."}
      </p>

      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <div className="space-y-4 rounded-xl border border-border bg-background p-4">
          <h3 className="font-semibold">Billing information</h3>
          {field(
            "buyer-name",
            "Full name",
            <input
              id="buyer-name"
              name="name"
              autoComplete="name"
              defaultValue={viewer?.name ?? ""}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "buyer-name-error" : undefined}
              className={inputBase}
            />,
            errors.name
          )}
          {field(
            "buyer-email",
            "Email address",
            <input
              id="buyer-email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={viewer?.email ?? ""}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "buyer-email-error" : undefined}
              className={inputBase}
            />,
            errors.email
          )}
          {field(
            "buyer-phone",
            "Phone number",
            <div
              className={cn(
                "flex overflow-hidden rounded-lg border border-border bg-background transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100",
                errors.phone && "border-red-500"
              )}
            >
              <span className="flex shrink-0 items-center gap-2 border-r border-border px-3.5 text-base">
                <IndiaFlag title="India" className="h-4 w-6" />
                +91
              </span>
              <input
                id="buyer-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                defaultValue={phoneDigits}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "buyer-phone-error" : undefined}
                className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-base outline-none placeholder:text-slate-400"
              />
            </div>,
            errors.phone
          )}
        </div>

        <div className="rounded-xl border border-border bg-background p-4 text-sm">
          <h3 className="font-semibold">Order summary</h3>
          <div className="mt-3 flex items-start justify-between gap-4">
            <span className="min-w-0 break-words text-muted-foreground">1 × {title}</span>
            <span className="shrink-0 text-right">
              {showCompare && <span className="mr-2 text-muted-foreground line-through">{formatInr(compareAtPriceInr)}</span>}
              <span className="font-medium">{free ? "Free" : formatInr(priceInr)}</span>
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-dashed border-border pt-3 text-base font-semibold">
            <span>Amount to be paid</span>
            <span>{free ? "₹0" : formatInr(priceInr)}</span>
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

        <button
          type="submit"
          disabled={pending || phase !== "idle" || !hydrated || Boolean(disabledReason)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-base font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {(pending || phase !== "idle") && <Spinner size={18} label="" className="text-white" />}
          {phase === "confirming"
            ? "Confirming your payment…"
            : phase === "paying"
              ? "Complete the payment…"
              : pending
                ? "Please wait…"
                : free
                  ? "Get access"
                  : `Proceed to pay ${formatInr(priceInr)}`}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          By continuing you agree to the Terms and the Privacy Policy.
        </p>
      </form>
    </section>
  );
}
