"use client";

import { CircleCheck, Clock, Copy, IndianRupee, MousePointerClick, ShoppingBag, Wallet } from "lucide-react";
import { AffiliatePaymentSection } from "@/components/affiliates/payment-section";
import { SaleStatus, copyText, th } from "@/components/affiliates/shared";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

// One creator's block on the affiliate's page: figures, links, sales, payments and where to be paid.
export function AffiliateHome({ block }) {
  const figures = [
    { name: "Clicks", value: block.clicks.toLocaleString("en-IN"), icon: MousePointerClick, tone: "bg-slate-100 text-slate-700" },
    { name: "Sales", value: block.saleCount.toLocaleString("en-IN"), icon: ShoppingBag, tone: "bg-violet-100 text-violet-700" },
    { name: "Earned", value: formatInr(block.earned), icon: IndianRupee, tone: "bg-brand-100 text-brand-700" },
    { name: "On hold", value: formatInr(block.onHold), icon: Clock, tone: "bg-amber-100 text-amber-700" },
    { name: "Ready", value: formatInr(block.ready), icon: Wallet, tone: "bg-sky-100 text-sky-700" },
    { name: "Paid", value: formatInr(block.paid), icon: CircleCheck, tone: "bg-green-100 text-green-700" },
  ];
  return (
    <section aria-label={block.creatorName} className="sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <h2 className="pb-3 text-lg font-semibold sm:px-6 sm:py-4">{block.creatorName}</h2>
      {block.paused && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-900 sm:mb-0 sm:rounded-none sm:border-t sm:border-border sm:px-6">Your links are paused, so new sales do not earn. What you already earned stays.</p>}
      {/* Separate cards with space between them, so no two borders ever sit side by side. */}
      <dl className="grid grid-cols-2 gap-3 border-border pb-5 sm:grid-cols-3 sm:border-t sm:px-6 sm:py-5 xl:grid-cols-6">
        {figures.map(({ name, value, icon: Icon, tone }) => (
          <div key={name} className="rounded-xl border border-border bg-background p-4">
            <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", tone)}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {name}
            </dt>
            <dd className="mt-3 break-words text-2xl font-semibold tracking-tight">{value}</dd>
          </div>
        ))}
      </dl>

      {!block.paused && (
        <div className="border-border pb-5 sm:border-t sm:px-6 sm:py-5">
          <h3 className="font-semibold">Your links</h3>
          {block.links.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No offer is open to affiliates right now.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {block.links.map((l) => (
                <li key={l.id} className="rounded-xl border border-border bg-background p-4">
                  <p className="font-semibold">{l.title}</p>
                  <p className="text-sm text-muted-foreground">
                    You earn {l.percent}%, about {formatInr(Math.floor((l.priceInr * l.percent) / 100))} on a {formatInr(l.priceInr)} sale
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <code className="min-w-0 flex-1 break-all rounded-lg bg-surface px-3 py-2 text-sm">{l.path}</code>
                    <Button type="button" variant="outline" onClick={() => copyText(`${window.location.origin}${l.path}`, "Link copied")} className="h-10 px-4">
                      <Copy aria-hidden /> Copy link
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="overflow-hidden mb-5 rounded-xl border border-border bg-background sm:mb-0 sm:rounded-none sm:border-0 sm:border-t sm:bg-transparent">
        <h3 className="px-4 pt-5 font-semibold sm:px-6">Your sales</h3>
        {block.sales.length === 0 ? (
          <p className="px-4 pb-5 pt-2 text-sm text-muted-foreground sm:px-6">No sales yet. Share your link to get started.</p>
        ) : (
          <div className="overflow-x-auto pt-3">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-y border-border">
                  <th scope="col" className="px-4 sm:px-6 py-3 font-semibold">Buyer</th>
                  <th scope="col" className={th}>Offer</th>
                  <th scope="col" className={th}>Sale</th>
                  <th scope="col" className={th}>You earn</th>
                  <th scope="col" className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {block.sales.map((s) => (
                  <tr key={s.id} className="border-b border-border last:border-0">
                    <td className="px-4 sm:px-6 py-3">
                      <p className="font-medium">{s.buyer}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(s.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">{s.offer}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatInr(s.amountInr)}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">{formatInr(s.commissionInr)}</td>
                    <td className="px-4 py-3">
                      <SaleStatus status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {block.payments.length > 0 && (
        <div className="p-4 mb-5 rounded-xl border border-border bg-background sm:mb-0 sm:rounded-none sm:border-0 sm:border-t sm:bg-transparent sm:px-6 sm:py-5">
          <h3 className="font-semibold">Payments to you</h3>
          <ul className="mt-2 divide-y divide-border">
            {block.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="text-muted-foreground">
                  {formatDateTime(p.createdAt)}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
                <span className="font-semibold">{formatInr(p.amountInr)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="p-4 rounded-xl border border-border bg-background sm:mb-0 sm:rounded-none sm:border-0 sm:border-t sm:bg-transparent sm:px-6 sm:py-5">
        <h3 className="font-semibold">Payment details</h3>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">Where {block.creatorName} sends the commission you earn.</p>
        <AffiliatePaymentSection block={block} />
      </div>
    </section>
  );
}
