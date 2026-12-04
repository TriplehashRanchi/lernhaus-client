import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { RefundButton } from "@/components/admin/admin-actions";
import { Pager } from "@/components/dashboard/pager";
import { cn } from "@/lib/utils";

export const metadata = { title: "Orders · Admin" };

const PAGE_SIZE = 25;
const one = (v) => (typeof v === "string" ? v : "");
const STATE = {
  PAID: { label: "Paid", cls: "bg-green-600 text-white" },
  REFUNDED: { label: "Refunded", cls: "bg-amber-100 text-amber-800" },
  FAILED: { label: "Failed", cls: "bg-red-100 text-red-700" },
  CREATED: { label: "Unpaid", cls: "bg-slate-100 text-slate-500" },
};

export default async function AdminOrders({ searchParams }) {
  await requireAdmin("/admin/orders");
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 100);
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);

  const where = {
    status: { not: "CREATED" },
    amountInr: { gt: 0 },
    ...(q
      ? {
          OR: [
            { buyerName: { contains: q, mode: "insensitive" } },
            { buyerEmail: { contains: q, mode: "insensitive" } },
            { razorpayPaymentId: { contains: q } },
            { offer: { title: { contains: q, mode: "insensitive" } } },
            { offer: { creator: { displayName: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { offer: { select: { title: true, creator: { select: { displayName: true, isDemo: true } } } } },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <form action="/admin/orders" role="search" className="relative px-6 pb-5 pt-6">
          <Search className="pointer-events-none absolute left-10 top-[2.65rem] h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by buyer, email, offer, creator or payment ID"
            aria-label="Search orders"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
        </form>

        {orders.length === 0 ? (
          <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
            No orders found.{" "}
            {q && (
              <Link href="/admin/orders" className="font-medium text-brand-600 hover:underline">
                Clear search
              </Link>
            )}
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-6 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Buyer</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Offer and creator</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Amount</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-6 py-3 font-semibold"><span className="sr-only">Refund</span></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const s = STATE[o.status];
                  return (
                    <tr key={o.id} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-6 py-3.5">{formatDateTime(o.createdAt)}</td>
                      <td className="max-w-xs px-4 py-3.5">
                        <p className="break-words font-semibold">{o.buyerName}</p>
                        <p className="break-all text-muted-foreground">{o.buyerEmail}</p>
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <p className="break-words font-medium">{o.offer.title}</p>
                        <p className="text-muted-foreground">
                          {o.offer.creator.displayName}
                          {o.offer.creator.isDemo && (
                            <span className="ml-2 inline-block rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">Demo</span>
                          )}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <p className="text-base font-semibold">{formatInr(o.amountInr)}</p>
                        <p className="text-xs text-muted-foreground">
                          Creator {formatInr(o.creatorShareInr)} · Platform {formatInr(o.commissionInr)}
                        </p>
                        {o.razorpayPaymentId && <p className="font-mono text-xs text-muted-foreground">{o.razorpayPaymentId}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>{s.label}</span>
                      </td>
                      <td className="px-6 py-3.5">{o.status === "PAID" && o.razorpayPaymentId && <RefundButton orderId={o.id} label={`${formatInr(o.amountInr)} from ${o.buyerName}`} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={current} pages={pages} total={total} pageSize={PAGE_SIZE} hrefFor={(n) => `/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(n > 1 ? { page: String(n) } : {}) })}`} />
      </div>
    </div>
  );
}
