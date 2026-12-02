"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { CircleAlert, Plus, TicketPercent, X } from "lucide-react";
import { Dialog as DrawerPrimitive } from "@base-ui/react/dialog";
import { createCoupon } from "@/app/dashboard/coupons/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const empty = { code: "", type: "PERCENT", percent: "", amount: "", allOffers: true, offerIds: [], maxUses: "", startsAt: "", expiresAt: "" };
const box = "rounded-xl border border-border bg-background";
const plainInput = "h-14 w-full rounded-xl border border-border bg-background px-4 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";

function Note({ children }) {
  return (
    <p className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] leading-relaxed text-slate-800">
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 fill-amber-400 text-amber-50" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function FieldError({ children }) {
  return children ? (
    <p role="alert" className="mt-1.5 text-sm text-destructive">
      {children}
    </p>
  ) : null;
}

// "Create Coupon" drawer: slides in from the right. Code, which offers, percent or flat ₹ off,
// an optional usage limit and an optional expiry. The server checks everything again.
export function CreateCouponButton({ offers, creator }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState({});
  const [picking, setPicking] = useState(false);
  const [pending, startTransition] = useTransition();

  const set = (patch, clear) => {
    setV((x) => ({ ...x, ...patch }));
    if (clear) setErrors((e) => ({ ...e, [clear]: undefined }));
  };

  function close(next) {
    if (pending) return;
    setOpen(next);
    if (!next) setPicking(false);
  }

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await createCoupon(v);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not create the coupon.");
          return;
        }
        toast.success("Coupon created");
        setOpen(false);
        setV(empty);
        setErrors({});
        setPicking(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }


  const chosen = offers.filter((o) => v.offerIds.includes(o.id));
  const remaining = offers.filter((o) => !v.offerIds.includes(o.id));
  const chip = "inline-flex items-center gap-2 rounded-lg bg-slate-100 py-2 pl-3 pr-2 text-[15px] font-medium";

  return (
    <>
      {/* The same size as "Create offer" on the Offers page. */}
      <Button size="lg" className="h-11 px-5 text-base font-semibold" onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Create coupon
      </Button>

      <DrawerPrimitive.Root open={open} onOpenChange={close}>
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Backdrop className="drawer-backdrop fixed inset-0 z-50 bg-black/40" />
          <DrawerPrimitive.Popup
            className="drawer-panel fixed inset-y-0 right-0 z-50 flex flex-col bg-background shadow-2xl outline-none"
            style={{ width: "min(52rem, 100%)" }}
          >
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
              {/* header */}
              <div className="flex items-center gap-4 border-b border-border px-6 py-5 sm:px-8">
                <DrawerPrimitive.Close
                  type="button"
                  aria-label="Close"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200/60"
                >
                  <X className="h-5 w-5" aria-hidden />
                </DrawerPrimitive.Close>
                {creator?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={creator.avatarUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                    <TicketPercent className="h-6 w-6" aria-hidden />
                  </span>
                )}
                <div className="min-w-0">
                  {creator?.name && <p className="truncate text-sm text-muted-foreground">{creator.name}</p>}
                  <DrawerPrimitive.Title className="text-2xl font-semibold tracking-tight">Create Coupon</DrawerPrimitive.Title>
                </div>
              </div>

              {/* body */}
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
                <Note>
                  Note: the lowest price after a discount is ₹1, because payments can&apos;t be smaller. A 100% discount gives free access without
                  payment.
                </Note>

                {/* code */}
                <div>
                  <div className="relative">
                    <label htmlFor="c-code" className="sr-only">
                      Coupon code
                    </label>
                    <input
                      id="c-code"
                      value={v.code}
                      onChange={(e) => set({ code: e.target.value.toUpperCase().slice(0, 20) }, "code")}
                      placeholder="Enter Coupon Code"
                      maxLength={20}
                      autoComplete="off"
                      aria-invalid={Boolean(errors.code)}
                      className={cn(plainInput, "pr-20 uppercase placeholder:normal-case")}
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground">
                      {v.code.length} / 20
                    </span>
                  </div>
                  <FieldError>{errors.code}</FieldError>
                </div>

                {/* offers */}
                <div>
                  <div className={cn(box, "flex min-h-16 flex-wrap items-center gap-2 p-3", errors.offers && "border-destructive")}>
                    {v.allOffers ? (
                      <span className={chip}>
                        All offers
                        <button
                          type="button"
                          aria-label="Choose offers instead"
                          onClick={() => {
                            set({ allOffers: false }, "offers");
                            setPicking(true);
                          }}
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900"
                        >
                          <X className="h-4 w-4" aria-hidden />
                        </button>
                      </span>
                    ) : (
                      <>
                        {chosen.map((o) => (
                          <span key={o.id} className={chip}>
                            <span className="max-w-[16rem] truncate">{o.title}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${o.title}`}
                              onClick={() => set({ offerIds: v.offerIds.filter((id) => id !== o.id) }, "offers")}
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900"
                            >
                              <X className="h-4 w-4" aria-hidden />
                            </button>
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() => setPicking((p) => !p)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[15px] font-medium text-brand-700 hover:bg-muted"
                        >
                          <Plus className="h-4 w-4" aria-hidden /> {chosen.length ? "Add offer" : "Choose offers"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            set({ allOffers: true, offerIds: [] }, "offers");
                            setPicking(false);
                          }}
                          className="ml-auto text-sm text-muted-foreground hover:text-foreground hover:underline"
                        >
                          Use all offers
                        </button>
                      </>
                    )}
                  </div>
                  {!v.allOffers && picking && (
                    <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-border bg-background p-1.5 shadow-sm">
                      {remaining.length === 0 ? (
                        <p className="px-3 py-2.5 text-sm text-muted-foreground">{offers.length ? "All your paid offers are chosen." : "You have no paid offers yet."}</p>
                      ) : (
                        remaining.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => set({ offerIds: [...v.offerIds, o.id] }, "offers")}
                            className="flex w-full items-center rounded-lg px-3 py-2.5 text-left text-[15px] hover:bg-muted"
                          >
                            <span className="truncate">{o.title}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  <FieldError>{errors.offers}</FieldError>
                </div>

                <Note>Coupons work on paid offers only, not on free offers.</Note>

                {/* discount */}
                <div>
                  <div role="radiogroup" aria-label="Discount type" className="mb-2 flex gap-1 rounded-xl bg-slate-100 p-1">
                    {[
                      ["PERCENT", "Percent (%)"],
                      ["FLAT", "Flat amount (₹)"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={v.type === value}
                        onClick={() => set({ type: value }, "value")}
                        className={cn(
                          "h-11 flex-1 rounded-lg text-[15px] font-medium transition",
                          v.type === value ? "bg-background text-foreground shadow-sm" : "text-slate-500 hover:text-foreground"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className={cn(box, "flex overflow-hidden focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50", errors.value && "border-destructive")}>
                    {v.type === "FLAT" && <span className="flex items-center border-r border-border bg-slate-50 px-4 text-base text-slate-700">₹</span>}
                    <label htmlFor="c-value" className="sr-only">
                      {v.type === "PERCENT" ? "Discount percentage" : "Discount amount in rupees"}
                    </label>
                    <input
                      id="c-value"
                      inputMode="numeric"
                      value={v.type === "PERCENT" ? v.percent : v.amount}
                      onChange={(e) =>
                        set(v.type === "PERCENT" ? { percent: e.target.value.replace(/\D/g, "").slice(0, 3) } : { amount: e.target.value.replace(/\D/g, "").slice(0, 6) }, "value")
                      }
                      placeholder={v.type === "PERCENT" ? "Enter Discount Percentage" : "Enter Discount Amount"}
                      aria-invalid={Boolean(errors.value)}
                      className="h-14 min-w-0 flex-1 bg-background px-4 text-base outline-none placeholder:text-slate-500"
                    />
                    <span className="flex items-center border-l border-border bg-slate-50 px-4 text-base text-slate-700">{v.type === "PERCENT" ? "% off" : "off"}</span>
                  </div>
                  <FieldError>{errors.value}</FieldError>
                </div>

                {/* usage limit */}
                <div>
                  <label htmlFor="c-max" className="sr-only">
                    Total usages
                  </label>
                  <input
                    id="c-max"
                    inputMode="numeric"
                    value={v.maxUses}
                    onChange={(e) => set({ maxUses: e.target.value.replace(/\D/g, "").slice(0, 7) }, "maxUses")}
                    placeholder="Enter Total Usages (optional)"
                    aria-invalid={Boolean(errors.maxUses)}
                    className={plainInput}
                  />
                  <FieldError>{errors.maxUses}</FieldError>
                </div>

                {/* validity */}
                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700">
                    Valid from – to <span className="font-normal text-muted-foreground">(optional, Indian Standard Time)</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor="c-start" className="sr-only">
                      Start date and time
                    </label>
                    <input
                      id="c-start"
                      type="datetime-local"
                      value={v.startsAt}
                      onChange={(e) => set({ startsAt: e.target.value }, "startsAt")}
                      aria-invalid={Boolean(errors.startsAt)}
                      className="h-14 min-w-0 flex-1 rounded-xl border-0 bg-slate-100 px-5 text-base font-medium outline-none focus:ring-3 focus:ring-ring/50 aria-invalid:ring-2 aria-invalid:ring-destructive"
                    />
                    <span className="text-slate-500">to</span>
                    <label htmlFor="c-exp" className="sr-only">
                      End date and time
                    </label>
                    <input
                      id="c-exp"
                      type="datetime-local"
                      value={v.expiresAt}
                      min={v.startsAt || undefined}
                      onChange={(e) => set({ expiresAt: e.target.value }, "expiresAt")}
                      aria-invalid={Boolean(errors.expiresAt)}
                      className="h-14 min-w-0 flex-1 rounded-xl border-0 bg-slate-100 px-5 text-base font-medium outline-none focus:ring-3 focus:ring-ring/50 aria-invalid:ring-2 aria-invalid:ring-destructive"
                    />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Leave the start empty to make it work straight away, and the end empty so it never expires.
                    {(v.startsAt || v.expiresAt) && (
                      <>
                        {" "}
                        <button type="button" onClick={() => set({ startsAt: "", expiresAt: "" }, "expiresAt")} className="font-medium text-brand-700 hover:underline">
                          Clear dates
                        </button>
                      </>
                    )}
                  </p>
                  <FieldError>{errors.startsAt}</FieldError>
                  <FieldError>{errors.expiresAt}</FieldError>
                </div>
              </div>

              {/* footer */}
              <div className="border-t border-border px-6 py-5 sm:px-8">
                <Button type="submit" size="lg" disabled={pending} className="h-12 min-w-32 px-7 text-base">
                  {pending ? "Creating…" : "Submit"}
                </Button>
              </div>
            </form>
          </DrawerPrimitive.Popup>
        </DrawerPrimitive.Portal>
      </DrawerPrimitive.Root>
    </>
  );
}
