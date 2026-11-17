"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { startCheckout } from "@/app/c/actions";
import { IndiaFlag } from "@/components/icons/india-flag";
import { Spinner } from "@/components/ui/spinner";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

const inputBase =
  "w-full rounded-lg border border-border bg-background px-3.5 py-3 text-base outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-invalid:border-red-500";

// Right column of the offer page: who is buying, what it costs, and the pay button.
// The form reads its values from the DOM at submit time, so text typed before the page finished
// loading is never lost.
export function CheckoutCard({ offerId, title, type, priceInr, compareAtPriceInr, viewer, disabledReason }) {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const free = type === "FREE";
  const showCompare = !free && compareAtPriceInr != null && compareAtPriceInr > priceInr;
  const phoneDigits = viewer?.phone ? viewer.phone.replace(/^\+91/, "") : "";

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
        if (res?.error) setNotice(res.error);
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
        {notice && (
          <p role="alert" className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-slate-800">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !hydrated || Boolean(disabledReason)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-base font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending && <Spinner size={18} label="" className="text-white" />}
          {free ? "Get access" : `Proceed to pay ${formatInr(priceInr)}`}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          By continuing you agree to the Terms and the Privacy Policy.
        </p>
      </form>
    </section>
  );
}
