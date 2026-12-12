"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Copy, Info, Landmark, Smartphone } from "lucide-react";
import { recordPayment } from "@/app/dashboard/affiliates/actions";
import { SalesDialog, countSales } from "@/components/affiliates/sales-dialog";
import { big, copyText, th } from "@/components/affiliates/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NOTE_MAX } from "@/lib/affiliate-meta";
import { formatDateTime } from "@/lib/dates";
import { maskAccount } from "@/lib/mask";
import { formatInr } from "@/lib/money";

// One detail to copy into a banking or UPI app.
function Detail({ label, value }) {
  return (
    <div className="flex items-center gap-4 px-5 py-1.5">
      <dt className="w-32 shrink-0 text-muted-foreground sm:w-40">{label}</dt>
      <dd className="min-w-0 flex-1 break-all text-base font-semibold">{value}</dd>
      <button
        type="button"
        onClick={() => copyText(value, `${label} copied`)}
        aria-label={`Copy ${label}`}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-brand-600 outline-none transition hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Copy className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

// One way of paying, with its details listed under a small heading.
function PayMethod({ icon: Icon, title, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border">
      <h3 className="flex items-center gap-2 border-b border-border bg-surface px-5 py-2.5 font-semibold">
        <Icon className="h-4 w-4 text-brand-600" aria-hidden /> {title}
      </h3>
      <dl className="divide-y divide-border">{children}</dl>
    </section>
  );
}

// "I have sent this money": records it, with an optional note such as the payment reference.
function PayForm({ row, onDone }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await recordPayment(row.id, { expectedInr: row.ready, note });
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not record the payment.");
          router.refresh();
          return;
        }
        toast.success("Marked as paid");
        router.refresh();
        onDone();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand-50 px-5 py-4">
        <p className="text-base font-semibold">Amount to send</p>
        <p className="text-3xl font-bold text-brand-700">{formatInr(row.ready)}</p>
      </div>

      {row.upiId && (
        <PayMethod icon={Smartphone} title="Pay by UPI">
          <Detail label="UPI ID" value={row.upiId} />
        </PayMethod>
      )}
      {row.bank && (
        <PayMethod icon={Landmark} title="Pay by bank transfer">
          <Detail label="Account holder" value={row.bank.name} />
          <Detail label="Account number" value={row.bank.number} />
          <Detail label="IFSC" value={row.bank.ifsc} />
        </PayMethod>
      )}
      {!row.upiId && !row.bank && <p className="rounded-2xl bg-amber-50 px-5 py-4 text-amber-800">They have not added payment details. Ask them at {row.email}.</p>}

      <div className="space-y-2">
        <Label htmlFor="pay-note">Reference note (optional)</Label>
        <Input id="pay-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} placeholder="Payment reference number" className="h-11" />
      </div>

      <p className="flex items-start gap-2 text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Send the money yourself first, by UPI or bank. This only records that you did.
      </p>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" size="lg" onClick={onDone} className={big}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={pending} className={big}>
          {pending ? "Saving…" : "Mark as paid"}
        </Button>
      </div>
    </form>
  );
}

export function AffiliatePayouts({ rows, holdDays }) {
  const [paying, setPaying] = useState(null);
  const [viewing, setViewing] = useState(null); // the affiliate whose sales are in the window
  const history = rows.flatMap((r) => r.payments.map((p) => ({ ...p, name: r.name }))).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const current = rows.find((r) => r.id === paying);

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        You pay affiliates yourself. A commission is held for {holdDays} days in case of a refund, then shows as ready to pay.
      </p>
      <section aria-label="What you owe" className="overflow-hidden rounded-2xl border border-border bg-background">
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-muted-foreground">You have no affiliates yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-4 font-semibold">Affiliate</th>
                  <th scope="col" className={th}>Pay to</th>
                  <th scope="col" className={th}>On hold</th>
                  <th scope="col" className={th}>Ready to pay</th>
                  <th scope="col" className={th}>Paid</th>
                  <th scope="col" className={`${th} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-6 py-4">
                      <p className="font-semibold">{r.name}</p>
                      <p className="break-all text-muted-foreground">{r.email}</p>
                      {r.sales.length > 0 && (
                        <button type="button" onClick={() => setViewing(r.id)} aria-haspopup="dialog" className="mt-1 font-semibold text-brand-600 underline">
                          {countSales(r.sales)}
                        </button>
                      )}
                    </td>
                    <td data-label="Pay to" className="px-4 py-4">
                      {r.upiId && <p className="break-all">{r.upiId}</p>}
                      {r.bank && (
                        <p className="text-muted-foreground">
                          {maskAccount(r.bank.last4)} · {r.bank.ifsc}
                        </p>
                      )}
                      {!r.upiId && !r.bank && <span className="text-muted-foreground">Not added</span>}
                    </td>
                    <td data-label="On hold" className="whitespace-nowrap px-4 py-4">{formatInr(r.onHold)}</td>
                    <td data-label="Ready to pay" className="whitespace-nowrap px-4 py-4">
                      <p className="text-base font-semibold">{formatInr(r.ready)}</p>
                      {r.recover > 0 && <p className="text-xs text-amber-700">{formatInr(r.recover)} paid for refunded sales, held back next time</p>}
                    </td>
                    <td data-label="Paid" className="whitespace-nowrap px-4 py-4">{formatInr(r.paid)}</td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end">
                        <Button type="button" disabled={r.ready <= 0} onClick={() => setPaying(r.id)} className="h-10 px-4">
                          Mark as paid
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-border bg-background">
          <h2 className="px-6 py-4 text-lg font-semibold">Payment history</h2>
          <ul className="divide-y divide-border border-t border-border">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-sm">
                <span>
                  <span className="font-semibold">{p.name}</span>
                  <span className="block text-muted-foreground">
                    {formatDateTime(p.createdAt)}
                    {p.note ? ` · ${p.note}` : ""}
                  </span>
                </span>
                <span className="text-base font-semibold">{formatInr(p.amountInr)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SalesDialog row={rows.find((r) => r.id === viewing)} onClose={() => setViewing(null)} />

      <Dialog open={Boolean(current)} onOpenChange={(open) => !open && setPaying(null)}>
        {/* Same look as the sales window: wide, no outline, only a soft shadow. */}
        <DialogContent className="max-h-[94vh] gap-4 overflow-y-auto p-7 ring-0" style={{ maxWidth: "min(40rem, calc(100% - 2rem))", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}>
          <div className="space-y-2 pr-8">
            <DialogTitle className="break-words text-xl font-semibold">Pay {current?.name}</DialogTitle>
            <DialogDescription className="break-all">{current?.email}</DialogDescription>
          </div>
          {current && <PayForm key={current.id} row={current} onDone={() => setPaying(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
