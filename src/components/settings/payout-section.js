"use client";

import { useState } from "react";
import { BadgeCheck, Clock, Landmark, Pencil, Plus, TriangleAlert } from "lucide-react";
import { PayoutForm } from "@/components/settings/payout-form";
import { maskAccount, maskPan } from "@/lib/mask";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS = {
  PENDING: { icon: Clock, cls: "bg-amber-50 text-amber-800", label: "Waiting for verification", text: "We check new details before the first payout." },
  VERIFIED: { icon: BadgeCheck, cls: "bg-green-50 text-green-800", label: "Verified", text: "You can request payouts." },
  REJECTED: { icon: TriangleAlert, cls: "bg-red-50 text-red-700", label: "Needs changes", text: "" },
};

// The Payment details page. With nothing saved it is one big "Add bank account" tile; once saved it
// shows the account as a card with an Edit button. Both open the form on the page itself, in place
// of the tile or card, and Cancel or a successful save brings it back.
// `account` holds only safe values: the PAN and account number reach the browser as last four digits.
export function PayoutSection({ account, locked }) {
  const [editing, setEditing] = useState(false);
  const status = account ? STATUS[account.status] : null;

  return (
    <div className="rounded-2xl border border-border bg-background p-5">
      {editing ? (
        <div>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{account ? "Edit bank account" : "Add bank account"}</h2>
            <Button type="button" variant="ghost" size="lg" onClick={() => setEditing(false)} className="h-10">
              Cancel
            </Button>
          </div>
          <PayoutForm account={account} locked={locked} embedded onSaved={() => setEditing(false)} />
        </div>
      ) : !account ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Add bank account"
          className="flex min-h-64 w-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-800 transition hover:border-slate-400 hover:bg-slate-100/70 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-slate-600">
            <Plus className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-lg font-semibold">Add bank account</span>
        </button>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border p-5">
            <div className="flex min-w-0 items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800">
                <Landmark className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="break-words text-lg font-semibold">{account.legalName}</p>
                {account.accountLast4 && <p className="mt-0.5 text-sm text-muted-foreground">Bank account {maskAccount(account.accountLast4)}</p>}
                {account.ifsc && <p className="text-sm text-muted-foreground">IFSC {account.ifsc}</p>}
                {account.upiId && <p className="break-all text-sm text-muted-foreground">UPI {account.upiId}</p>}
                <p className="text-sm text-muted-foreground">PAN {maskPan(account.panLast4)}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="lg" onClick={() => setEditing(true)} disabled={locked} className="h-10">
              <Pencil aria-hidden /> Edit
            </Button>
          </div>

          <div className={cn("flex items-start gap-3 rounded-xl px-4 py-3 text-sm", status.cls)}>
            <status.icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <div>
              <p>
                <span className="font-semibold">{status.label}.</span> {status.text}
              </p>
              {account.statusNote && <p className="mt-1 font-medium">{account.statusNote}</p>}
            </div>
          </div>
          {locked && <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">A payout is being processed, so these details are locked until it is paid.</p>}
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        We pay your earnings to this account. Your PAN and bank account number are stored encrypted, and we only ever show the last four digits.
      </p>
    </div>
  );
}
