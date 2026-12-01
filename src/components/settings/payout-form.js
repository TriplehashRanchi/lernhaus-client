"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { BadgeCheck, Clock, TriangleAlert } from "lucide-react";
import { savePayoutAccount } from "@/app/dashboard/settings/actions";
import { Field, inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { maskAccount, maskPan } from "@/lib/mask";

const STATUS = {
  PENDING: { icon: Clock, cls: "bg-amber-50 text-amber-800", text: "Waiting for verification. We check new details before the first payout." },
  VERIFIED: { icon: BadgeCheck, cls: "bg-green-50 text-green-800", text: "Verified. You can request payouts." },
  REJECTED: { icon: TriangleAlert, cls: "bg-red-50 text-red-700", text: "These details need changes." },
};

// `account` holds only safe values from the server: the encrypted PAN and account number never
// reach the browser, just their last four digits.
// `embedded` is for use inside a pop-up: no outer padding and no status banner (the page shows it).
export function PayoutForm({ account, locked, embedded = false, onSaved }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [errors, setErrors] = useState({});
  const status = account ? STATUS[account.status] : null;

  function submit(e) {
    e.preventDefault();
    setErrors({});
    // Keep the form element: the event is gone by the time the save finishes.
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    startTransition(async () => {
      try {
        const res = await savePayoutAccount(fd);
        if (res?.fieldErrors) setErrors(res.fieldErrors);
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success(res.unchanged ? "Nothing changed" : "Payout details saved");
        if (!res.unchanged) for (const el of formEl.querySelectorAll("[data-secret]")) el.value = "";
        router.refresh();
        onSaved?.();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className={cn("space-y-5", !embedded && "p-6")} aria-label="Payout details">
      {status && !embedded && (
        <div className={cn("flex items-start gap-3 rounded-xl px-4 py-3 text-sm", status.cls)}>
          <status.icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            <p>{status.text}</p>
            {account.statusNote && <p className="mt-1 font-medium">{account.statusNote}</p>}
          </div>
        </div>
      )}
      {locked && !embedded && <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">A payout is being processed, so these details are locked until it is paid.</p>}

      <p className="text-sm text-muted-foreground">
        We pay your earnings to this account. Your PAN and bank account number are stored encrypted, and we only ever show the last four digits.
      </p>

      <fieldset disabled={locked} className="space-y-5 disabled:opacity-60">
        <Field label="Name on the bank account and PAN" htmlFor="pay-name" required error={errors.legalName}>
          <input id="pay-name" name="legalName" defaultValue={account?.legalName ?? ""} maxLength={80} autoComplete="off" aria-invalid={Boolean(errors.legalName)} className={inputClass} />
        </Field>

        <Field
          label="PAN"
          htmlFor="pay-pan"
          required={!account}
          hint={account ? `Saved: ${maskPan(account.panLast4)}. Leave blank to keep it.` : "Needed for tax records."}
          error={errors.pan}
        >
          <input id="pay-pan" name="pan" data-secret placeholder="ABCDE1234F" maxLength={10} autoComplete="off" aria-invalid={Boolean(errors.pan)} className={cn(inputClass, "uppercase")} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Bank account number"
            htmlFor="pay-account"
            hint={account?.accountLast4 ? `Saved: ${maskAccount(account.accountLast4)}. Leave blank to keep it.` : undefined}
            error={errors.accountNumber}
          >
            <input id="pay-account" name="accountNumber" data-secret inputMode="numeric" maxLength={18} autoComplete="off" aria-invalid={Boolean(errors.accountNumber)} className={inputClass} />
          </Field>
          <Field label="Confirm account number" htmlFor="pay-account2" error={errors.accountNumberConfirm}>
            <input id="pay-account2" name="accountNumberConfirm" data-secret inputMode="numeric" maxLength={18} autoComplete="off" aria-invalid={Boolean(errors.accountNumberConfirm)} className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="IFSC code" htmlFor="pay-ifsc" error={errors.ifsc}>
            <input id="pay-ifsc" name="ifsc" defaultValue={account?.ifsc ?? ""} maxLength={11} autoComplete="off" aria-invalid={Boolean(errors.ifsc)} className={cn(inputClass, "uppercase")} />
          </Field>
          <Field label="UPI ID (optional)" htmlFor="pay-upi" error={errors.upiId}>
            <input id="pay-upi" name="upiId" defaultValue={account?.upiId ?? ""} placeholder="name@bank" maxLength={80} autoComplete="off" aria-invalid={Boolean(errors.upiId)} className={inputClass} />
          </Field>
        </div>
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending || !hydrated || locked} className="h-11 px-6 font-semibold">
          {pending && <Spinner size={16} label="Saving" className="text-current" />}
          Save payout details
        </Button>
      </div>
    </form>
  );
}
