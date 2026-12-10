"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { Spinner } from "@/components/ui/spinner";
import { refundOrderAsOwner } from "@/app/dashboard/(shell)/orders/actions";

// The school owner's refund, on an academy (white-label): the money goes back from their own Razorpay account.
export function OwnerRefundButton({ orderId, label }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="mt-2">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          const ok = await askConfirm({
            title: "Refund order",
            message: `Refund ${label} in full from your Razorpay account? The student loses access to what this order gave them.`,
            action: "Refund",
          });
          if (!ok) return;
          setError("");
          startTransition(async () => {
            try {
              const res = await refundOrderAsOwner(orderId);
              if (res?.ok) {
                toast.success("Refund sent");
                router.refresh();
              } else setError(res?.error ?? "That did not work. Please try again.");
            } catch {
              setError("Network problem. Please try again.");
            }
          });
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-muted disabled:opacity-60"
      >
        {pending && <Spinner size={12} label="Refunding" className="text-current" />} Refund
      </button>
      {error && <p role="alert" className="mt-1 max-w-xs text-xs text-destructive">{error}</p>}
    </div>
  );
}
