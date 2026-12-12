import Link from "next/link";
import { BadgeCheck, Clock, TriangleAlert, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/dates";
import { commissionPercent, creatorBalance, holdDays, minPayoutPaise } from "@/lib/payments";
import { Pager } from "@/components/dashboard/pager";
import { RequestPayoutButton } from "@/components/earnings/request-payout";
import { cn } from "@/lib/utils";
import { notFound } from "next/navigation";
import { isAcademy } from "@/lib/site";

export const metadata = { title: "Earnings" };

const PAGE_SIZE = 20;
const one = (v) => (typeof v === "string" ? v : "");

const PAYOUT_STATUS = {
  REQUESTED: { label: "In review", cls: "bg-amber-100 text-amber-800" },
  PAID: { label: "Paid", cls: "bg-green-600 text-white" },
  REJECTED: { label: "Rejected", cls: "bg-red-100 text-red-700" },
};
const TYPE_LABEL = { SALE: "Sale", REFUND: "Refund", PAYOUT: "Payout requested", PAYOUT_REVERSAL: "Payout returned", ADJUSTMENT: "Adjustment" };

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4 sm:p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-xl sm:text-3xl font-semibold tracking-tight">{value}</dd>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default async function EarningsPage({ searchParams }) {
  // Payouts exist only on the marketplace: an academy is paid straight into its own gateway.
  if (isAcademy()) notFound();
  const { creator } = await requireModule("earnings", "/dashboard/earnings");
  const sp = await searchParams;
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);
  const now = new Date();

  const [balance, account, total, entries, payouts] = await Promise.all([
    creatorBalance(creator.id, now),
    db.payoutAccount.findUnique({ where: { creatorId: creator.id }, select: { status: true, statusNote: true } }),
    db.ledgerEntry.count({ where: { creatorId: creator.id } }),
    db.ledgerEntry.findMany({
      where: { creatorId: creator.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { order: { select: { buyerName: true, offer: { select: { title: true } } } } },
    }),
    db.payout.findMany({ where: { creatorId: creator.id }, orderBy: { requestedAt: "desc" }, take: 10 }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);
  const available = Math.max(balance.available, 0);
  const min = minPayoutPaise();

  let payoutNote;
  if (!account) {
    payoutNote = (
      <p className="flex items-start gap-2 text-sm text-amber-800">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          Add your bank account or UPI to get paid.{" "}
          <Link href="/dashboard/settings/payout" className="font-semibold underline">
            Add payout details
          </Link>
        </span>
      </p>
    );
  } else if (account.status === "PENDING") {
    payoutNote = (
      <p className="flex items-start gap-2 text-sm text-amber-800">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>Your payout details are waiting for verification. You can request a payout once they are verified.</span>
      </p>
    );
  } else if (account.status === "REJECTED") {
    payoutNote = (
      <p className="flex items-start gap-2 text-sm text-red-700">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          Your payout details need changes{account.statusNote ? `: ${account.statusNote}` : "."}{" "}
          <Link href="/dashboard/settings/payout" className="font-semibold underline">
            Update details
          </Link>
        </span>
      </p>
    );
  } else {
    payoutNote = (
      <p className="flex items-start gap-2 text-sm text-green-800">
        <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>Payout details verified.</span>
      </p>
    );
  }

  const canRequest = account?.status === "VERIFIED" && available >= min;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Earnings</h1>

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Available to withdraw" value={formatInr(available)} hint={balance.available < 0 ? `A refund took your balance ${formatInr(-balance.available)} below zero. It is recovered from your next sales.` : undefined} />
        <Stat label="Pending" value={formatInr(Math.max(balance.pending, 0))} hint={`Sales are held for ${holdDays()} days before you can withdraw them`} />
        <Stat label="In review" value={formatInr(balance.inReview)} hint="Payouts we are sending" />
        <Stat label="Paid out" value={formatInr(balance.paidOut)} />
      </dl>

      <section aria-label="Request a payout" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background p-5">
        <div className="min-w-0 basis-full space-y-2 sm:flex-1 sm:basis-0">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Wallet className="h-5 w-5 text-brand-600" aria-hidden /> Withdraw your earnings
          </h2>
          <p className="text-sm text-muted-foreground">
            You keep {100 - commissionPercent()}% of every sale. The smallest payout is {formatInr(min)}.
          </p>
          {payoutNote}
        </div>
        <RequestPayoutButton label={available > 0 ? `Request payout of ${formatInr(available)}` : "Request payout"} disabled={!canRequest} />
      </section>

      <section aria-label="Payouts" className="overflow-hidden rounded-2xl border border-border bg-background">
        <h2 className="px-6 pb-4 pt-6 text-lg font-semibold">Payouts</h2>
        {payouts.length === 0 ? (
          <p className="border-t border-border px-6 py-10 text-center text-sm text-muted-foreground">No payouts yet.</p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-6 py-3 font-semibold">Requested</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Amount</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Sent to</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Reference</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => {
                  const s = PAYOUT_STATUS[p.status];
                  return (
                    <tr key={p.id} className="border-b border-border last:border-0">
                      <td data-label="Requested" className="whitespace-nowrap px-6 py-3.5">{formatDateTime(p.requestedAt)}</td>
                      <td data-label="Amount" className="whitespace-nowrap px-4 py-3.5 font-semibold">{formatInr(p.amountInr)}</td>
                      <td data-label="Sent to" className="px-4 py-3.5 text-muted-foreground">{p.destination}</td>
                      <td data-label="Status" className="px-4 py-3.5">
                        <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>{s.label}</span>
                        {p.status === "REJECTED" && p.note && <p className="mt-1 text-xs text-muted-foreground">{p.note}</p>}
                      </td>
                      <td data-label="Reference" className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{p.reference ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Ledger" className="overflow-hidden rounded-2xl border border-border bg-background">
        <h2 className="px-6 pb-4 pt-6 text-lg font-semibold">Transactions</h2>
        {entries.length === 0 ? (
          <p className="border-t border-border px-6 py-10 text-center text-sm text-muted-foreground">
            Your earnings from sales will show up here.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-6 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Details</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th scope="col" className="px-6 py-3 font-semibold">Withdrawable</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="border-b border-border last:border-0">
                    <td data-label="Date" className="whitespace-nowrap px-6 py-3.5">{formatDateTime(e.createdAt)}</td>
                    <td data-label="Details" className="px-4 py-3.5">
                      <p className="font-medium">{TYPE_LABEL[e.type]}</p>
                      {e.order && (
                        <p className="break-words text-xs text-muted-foreground">
                          {e.order.offer.title} · {e.order.buyerName}
                        </p>
                      )}
                      {!e.order && e.note && e.type === "ADJUSTMENT" && <p className="text-xs text-muted-foreground">{e.note}</p>}
                    </td>
                    <td data-label="Amount" className={cn("whitespace-nowrap px-4 py-3.5 text-right font-semibold", e.amountInr < 0 ? "text-red-700" : "text-green-700")}>
                      {e.amountInr > 0 ? "+" : ""}
                      {formatInr(e.amountInr)}
                    </td>
                    <td data-label="Withdrawable" className="whitespace-nowrap px-6 py-3.5 text-muted-foreground">
                      {e.amountInr > 0 && e.availableAt > now ? `From ${formatDate(e.availableAt)}` : "Now"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={current} pages={pages} total={total} pageSize={PAGE_SIZE} hrefFor={(n) => `/dashboard/earnings${n > 1 ? `?page=${n}` : ""}`} />
      </section>
    </div>
  );
}
