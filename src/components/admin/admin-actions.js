"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { markPayoutPaid, refundPaidOrder, rejectPayout, rejectPayoutAccount, verifyPayoutAccount } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { askConfirm } from "@/components/confirm";

const inputCls = "h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50";

// Runs a server action, shows its result, and refreshes the page on success.
function useRun(success) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  function run(fn) {
    setError("");
    startTransition(async () => {
      try {
        const res = await fn();
        if (res?.ok) {
          toast.success(success);
          router.refresh();
        } else setError(res?.error ?? "That did not work. Please try again.");
      } catch {
        setError("Network problem. Please try again.");
      }
    });
  }
  return { run, pending, error, ready: hydrated && !pending };
}

function Busy({ pending }) {
  return pending ? <Spinner size={14} label="Working" className="text-current" /> : null;
}

// A box that asks for a reason before rejecting.
function ReasonForm({ label, placeholder, onSubmit, onCancel, ready, submitLabel = "Reject" }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(text);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={label} maxLength={300} className={inputCls} />
      <Button type="submit" size="lg" variant="destructive" disabled={!ready} className="h-10">
        {submitLabel}
      </Button>
      <Button type="button" size="lg" variant="ghost" onClick={onCancel} className="h-10">
        Cancel
      </Button>
    </form>
  );
}

// What an admin can do with someone's payout details depends on where they stand:
//   PENDING   -> verify them, or reject them with a reason
//   VERIFIED  -> they are already verified, so the only action is to take the verification back
// The demo school's details are never verified (`demo`), so they can only be rejected.
export function AccountDecision({ creatorId, status = "PENDING", demo = false }) {
  const { run, pending, error, ready } = useRun("Done");
  const [rejecting, setRejecting] = useState(false);
  const verified = status === "VERIFIED";
  return (
    <div className="space-y-2">
      {rejecting ? (
        <ReasonForm
          label="Reason for rejecting the details"
          placeholder="What should the creator fix?"
          submitLabel={verified ? "Remove verification" : "Reject"}
          ready={ready}
          onCancel={() => setRejecting(false)}
          onSubmit={(t) => run(() => rejectPayoutAccount(creatorId, t))}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {!verified && !demo && (
            <Button type="button" size="lg" disabled={!ready} onClick={() => run(() => verifyPayoutAccount(creatorId))} className="h-10">
              <Busy pending={pending} /> Verify
            </Button>
          )}
          <Button type="button" size="lg" variant="outline" disabled={!ready} onClick={() => setRejecting(true)} className="h-10">
            {verified ? "Remove verification" : "Reject"}
          </Button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

// A payout of the demo school (`demo`) is never sent, so it can only be rejected.
export function PayoutDecision({ payoutId, demo = false }) {
  const { run, pending, error, ready } = useRun("Done");
  const [rejecting, setRejecting] = useState(false);
  const [reference, setReference] = useState("");
  return (
    <div className="space-y-2">
      {rejecting ? (
        <ReasonForm label="Reason for rejecting the payout" placeholder="Why is this payout rejected?" ready={ready} onCancel={() => setRejecting(false)} onSubmit={(t) => run(() => rejectPayout(payoutId, t))} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => markPayoutPaid(payoutId, reference));
          }}
          className="flex flex-wrap items-center gap-2"
        >
          {!demo && (
            <>
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank transfer reference (UTR)" aria-label="Transfer reference" maxLength={60} className={inputCls} />
              <Button type="submit" size="lg" disabled={!ready} className="h-10">
                <Busy pending={pending} /> Mark paid
              </Button>
            </>
          )}
          <Button type="button" size="lg" variant="outline" disabled={!ready} onClick={() => setRejecting(true)} className="h-10">
            Reject
          </Button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function RefundButton({ orderId, label }) {
  const { run, pending, error, ready } = useRun("Refund sent");
  return (
    <div>
      <Button
        type="button"
        size="lg"
        variant="outline"
        disabled={!ready}
        onClick={async () => {
          if (await askConfirm({ title: "Refund order", message: `Are you sure you want to refund ${label} in full? The buyer loses access and the creator's share is taken back.`, action: "Refund" })) run(() => refundPaidOrder(orderId));
        }}
        className="h-9"
      >
        <Busy pending={pending} /> Refund
      </Button>
      {error && <p role="alert" className="mt-1 max-w-xs text-xs text-destructive">{error}</p>}
    </div>
  );
}
