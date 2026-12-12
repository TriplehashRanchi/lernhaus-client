"use client";

import { SaleStatus, th } from "@/components/affiliates/shared";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/dates";
import { formatInr } from "@/lib/money";

// A refunded sale stays in a list but is not counted.
const counted = (sales) => sales.filter((s) => s.status !== "Cancelled");

export function countSales(sales) {
  const n = counted(sales).length;
  return `${n.toLocaleString("en-IN")} ${n === 1 ? "sale" : "sales"}`;
}

function SalesTable({ row }) {
  const total = (key) => counted(row.sales).reduce((sum, s) => sum + s[key], 0);
  return (
    <>
      <DialogDescription className="break-words">
        {row.email} · {countSales(row.sales)} · {formatInr(total("amountInr"))} sales amount · {formatInr(total("commissionInr"))} commission
      </DialogDescription>
      <div className="min-h-0 overflow-auto rounded-2xl border border-border">
        <table className="stack-table w-full min-w-[820px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-background shadow-[inset_0_-1px_0_var(--border)]">
            <tr className="text-base">
              <th scope="col" className="px-6 py-4 font-semibold">Buyer</th>
              <th scope="col" className={th}>Offer</th>
              <th scope="col" className={th}>Sold on</th>
              <th scope="col" className={th}>Price</th>
              <th scope="col" className={th}>Commission</th>
              <th scope="col" className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {row.sales.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-0">
                <td className="px-6 py-4">
                  <p className="font-semibold">{s.buyer}</p>
                  <p className="break-all text-muted-foreground">{s.email}</p>
                </td>
                <td data-label="Offer" className="px-4 py-4">{s.offer}</td>
                <td data-label="Sold on" className="whitespace-nowrap px-4 py-4">{formatDateTime(s.createdAt)}</td>
                <td data-label="Price" className="whitespace-nowrap px-4 py-4">{formatInr(s.amountInr)}</td>
                <td data-label="Commission" className="whitespace-nowrap px-4 py-4 font-semibold">{formatInr(s.commissionInr)}</td>
                <td data-label="Status" className="px-4 py-4">
                  <SaleStatus status={s.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// One affiliate's sales in a large window, used by the Affiliate Sales and Payouts tabs. `row` is that
// affiliate, or nothing when the window is closed.
export function SalesDialog({ row, onClose }) {
  return (
    <Dialog open={Boolean(row)} onOpenChange={(open) => !open && onClose()}>
      {/* No outline: only a soft shadow sets it apart, like the invitation window. */}
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 p-8 ring-0" style={{ maxWidth: "min(68rem, calc(100% - 2rem))", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}>
        <DialogTitle className="pr-8 text-xl font-semibold">Sales by {row?.name}</DialogTitle>
        {row && <SalesTable row={row} />}
      </DialogContent>
    </Dialog>
  );
}
