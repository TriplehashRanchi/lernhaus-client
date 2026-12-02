"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Landmark, Pencil, Plus } from "lucide-react";
import { savePayment } from "@/app/learn/(shell)/affiliate/actions";
import { Field, inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { maskAccount } from "@/lib/mask";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

// The same design as the creator's Payment details page (components/settings/payout-section.js and
// payout-form.js): a big "add" tile, then a card with an Edit button, with the form opening in place.

function PaymentForm({ block, onSaved }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState({});

  function save(details, done) {
    startTransition(async () => {
      try {
        const res = await savePayment(block.id, details);
        setErrors(res?.fieldErrors ?? {});
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success(done);
        router.refresh();
        onSaved();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const field = (name, label, { hint, className, ...input } = {}) => {
    const id = `${name}-${block.id}`;
    return (
      <Field label={label} htmlFor={id} hint={hint} error={errors[name]}>
        <input id={id} name={name} autoComplete="off" aria-invalid={Boolean(errors[name])} className={cn(inputClass, className)} {...input} />
      </Field>
    );
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save(Object.fromEntries(new FormData(e.currentTarget)), "Payment details saved");
      }}
      className="space-y-5"
      aria-label="Payment details"
    >
      <p className="text-sm text-muted-foreground">Add a bank account, a UPI ID, or both.</p>

      {field("accountName", "Name on the bank account", { defaultValue: block.bank?.name ?? "", maxLength: 80 })}

      <div className="grid gap-5 sm:grid-cols-2">
        {field("accountNumber", "Bank account number", {
          hint: block.bank ? `Saved: ${maskAccount(block.bank.last4)}. Leave blank to keep it.` : undefined,
          inputMode: "numeric",
          maxLength: 18,
        })}
        {/* An empty hint line keeps this box level with the one beside it. */}
        {field("accountNumberConfirm", "Confirm account number", { hint: block.bank ? " " : undefined, inputMode: "numeric", maxLength: 18 })}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {field("ifsc", "IFSC code", { defaultValue: block.bank?.ifsc ?? "", maxLength: 11, className: "uppercase" })}
        {field("upiId", "UPI ID (optional)", { defaultValue: block.upiId, placeholder: "name@bank", maxLength: 320 })}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {block.bank && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={pending}
            onClick={async () => (await askConfirm({ title: "Remove bank account", message: "Are you sure you want to remove your bank account?", action: "Remove" })) && save({ upiId: block.upiId, removeBank: true }, "Bank account removed")}
            className="mr-auto h-11 text-destructive hover:text-destructive"
          >
            Remove bank account
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending} className="h-11 px-6 font-semibold">
          {pending && <Spinner size={16} label="Saving" className="text-current" />}
          Save payment details
        </Button>
      </div>
    </form>
  );
}

// `block` holds only safe values: the account number reaches the browser as its last four digits.
export function AffiliatePaymentSection({ block }) {
  const [editing, setEditing] = useState(false);
  const { bank, upiId, creatorName } = block;
  const saved = Boolean(bank || upiId);

  return (
    <div className="max-w-3xl">
      {editing ? (
        <div>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h4 className="text-lg font-semibold">{saved ? "Edit payment details" : "Add payment details"}</h4>
            <Button type="button" variant="ghost" size="lg" onClick={() => setEditing(false)} className="h-10">
              Cancel
            </Button>
          </div>
          <PaymentForm block={block} onSaved={() => setEditing(false)} />
        </div>
      ) : !saved ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex min-h-64 w-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-800 transition hover:border-slate-400 hover:bg-slate-100/70 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-slate-600">
            <Plus className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold">Add bank account or UPI</span>
        </button>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border p-5">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800">
              <Landmark className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="break-words text-lg font-semibold">{bank ? bank.name : "UPI"}</p>
              {bank && <p className="mt-0.5 text-sm text-muted-foreground">Bank account {maskAccount(bank.last4)}</p>}
              {bank && <p className="text-sm text-muted-foreground">IFSC {bank.ifsc}</p>}
              {upiId && <p className="break-all text-sm text-muted-foreground">UPI {upiId}</p>}
            </div>
          </div>
          <Button type="button" variant="outline" size="lg" onClick={() => setEditing(true)} className="h-10">
            <Pencil aria-hidden /> Edit
          </Button>
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        {creatorName} pays your commission to these details. Your UPI ID and bank account number are stored encrypted, and you only ever see the last four digits of the account number.
      </p>
    </div>
  );
}
