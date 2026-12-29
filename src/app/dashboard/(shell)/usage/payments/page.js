import Link from "next/link";
import { ArrowLeft, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { usagePricing } from "@/lib/usage-rates";
import { openTopUp } from "@/lib/usage-credit";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/dashboard/pager";
import { TopUpButton } from "@/components/dashboard/top-up-button";

export const metadata = { title: "Payment history" };

const PAGE_SIZE = 25;

// Every video credit payment the school has made, newest first, with the button to add more.
export default async function UsagePaymentsPage({ searchParams }) {
  const { creator } = await requireOwner("/dashboard/usage/payments");
  const sp = await searchParams;
  // First, so a link that was just paid is already in the list below.
  const pending = await openTopUp(creator);

  const where = { creatorId: creator.id, status: "PAID" };
  const totals = await db.usageCredit.aggregate({ where, _count: true, _sum: { amountInr: true } });
  const pages = Math.max(1, Math.ceil(totals._count / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, parseInt(sp?.page, 10) || 1));
  const payments = await db.usageCredit.findMany({
    where,
    orderBy: [{ paidAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  const topUp = pending?.amountInr ?? Math.round(usagePricing().topUpInr * 100);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <Link href="/dashboard/usage" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Usage &amp; billing
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Payment history</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {totals._count > 0
                ? `${formatInr(totals._sum.amountInr ?? 0)} paid in ${totals._count} ${totals._count === 1 ? "payment" : "payments"}.`
                : "Every payment you add to your wallet is listed here."}
            </p>
          </div>
          <TopUpButton url={pending?.shortUrl} label={`Add ${formatInr(topUp)} to wallet`} />
        </div>
      </div>

      {payments.length === 0 ? (
        <EmptyState icon={Receipt} title="No payments yet" description="Add money to your wallet and the payment will show here." />
      ) : (
        <section aria-label="Payments" className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-4 py-4 font-semibold sm:px-6">Date</th>
                  <th scope="col" className="px-4 py-4 font-semibold">Payment ID</th>
                  <th scope="col" className="px-4 py-4 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-4 text-right font-semibold sm:px-6">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-4 py-4 sm:px-6">{formatDateTime(p.paidAt ?? p.createdAt)}</td>
                    <td className="break-all px-4 py-4 text-muted-foreground">{p.razorpayPaymentId ?? "—"}</td>
                    <td className="px-4 py-4">
                      <span className="inline-block rounded-full bg-green-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Paid</span>
                    </td>
                    <td className="px-4 py-4 text-right font-medium tabular-nums sm:px-6">{formatInr(p.amountInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={pages} total={totals._count} pageSize={PAGE_SIZE} hrefFor={(n) => `/dashboard/usage/payments${n > 1 ? `?page=${n}` : ""}`} />
        </section>
      )}
    </div>
  );
}
