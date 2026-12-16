import Link from "next/link";
import { ChevronsUpDown, Filter, Receipt, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/dashboard/pager";
import { cn } from "@/lib/utils";
import { isAcademy } from "@/lib/site";
import { OwnerRefundButton } from "@/components/dashboard/refund-button";
import { SoftForm } from "@/components/soft-form";

export const metadata = { title: "Orders" };

const PAGE_SIZE = 25;
const SORTS = ["date", "amount"];

// What the creator sees for an order. A PAID order of ₹0 is a free sign-up.
const STATES = {
  paid: { label: "Paid", cls: "bg-green-600 text-white" },
  free: { label: "Free", cls: "bg-slate-200 text-slate-700" },
  refunded: { label: "Refunded", cls: "bg-amber-100 text-amber-800" },
  failed: { label: "Failed", cls: "bg-red-100 text-red-700" },
  unpaid: { label: "Unpaid", cls: "bg-slate-100 text-slate-500" },
};
const FILTERS = [
  ["", "All orders"],
  ["paid", "Paid"],
  ["free", "Free"],
  ["refunded", "Refunded"],
  ["failed", "Failed"],
  ["unpaid", "Unpaid (checkout not finished)"],
];

function stateOf(o) {
  if (o.status === "PAID") return o.amountInr > 0 ? "paid" : "free";
  if (o.status === "REFUNDED") return "refunded";
  if (o.status === "FAILED") return "failed";
  return "unpaid";
}

// The database condition for each filter. "All orders" leaves out checkouts that were never paid.
function whereFor(filter) {
  switch (filter) {
    case "paid":
      return { status: "PAID", amountInr: { gt: 0 } };
    case "free":
      return { status: "PAID", amountInr: 0 };
    case "refunded":
      return { status: "REFUNDED" };
    case "failed":
      return { status: "FAILED" };
    case "unpaid":
      return { status: "CREATED" };
    default:
      return { status: { not: "CREATED" } };
  }
}

const one = (v) => (typeof v === "string" ? v : "");

export default async function OrdersPage({ searchParams }) {
  const { creator, member } = await requireModule("orders", "/dashboard/orders");
  // On an academy the owner refunds from here (the money is in their own Razorpay account).
  const canRefund = isAcademy() && !member;
  const sp = await searchParams;

  const q = one(sp.q).trim().slice(0, 100);
  const filter = FILTERS.some(([v]) => v && v === sp.status) ? sp.status : "";
  const sort = SORTS.includes(sp.sort) ? sp.sort : "date";
  const dir = sp.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);

  const mine = { offer: { creatorId: creator.id } };
  const where = {
    ...mine,
    ...whereFor(filter),
    ...(q
      ? {
          OR: [
            { buyerName: { contains: q, mode: "insensitive" } },
            { buyerEmail: { contains: q, mode: "insensitive" } },
            { buyerPhone: { contains: q } },
            { razorpayPaymentId: { contains: q } },
            { offer: { title: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, rows, anyOrder, revenue, paidCount, refunded] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: sort === "amount" ? [{ amountInr: dir }, { createdAt: "desc" }] : { createdAt: dir },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { offer: { select: { id: true, title: true } } },
    }),
    db.order.count({ where: { ...mine, status: { not: "CREATED" } } }),
    // Revenue: money kept, so refunded orders are not counted.
    db.order.aggregate({ where: { ...mine, status: "PAID" }, _sum: { amountInr: true } }),
    db.order.count({ where: { ...mine, status: "PAID", amountInr: { gt: 0 } } }),
    db.order.aggregate({ where: { ...mine, status: "REFUNDED" }, _count: true, _sum: { amountInr: true } }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);
  const filtered = Boolean(q || filter);

  const state = { q, status: filter, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" };
  const href = (changes = {}) => {
    const merged = { ...state, ...changes };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v !== "" && v != null) params.set(k, String(v));
    return `/dashboard/orders${params.size ? `?${params}` : ""}`;
  };
  const sortHref = (key) => href({ sort: key, dir: sort === key && dir === "asc" ? "desc" : "asc", page: "" });

  if (!filtered && anyOrder === 0) {
    return (
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
        <div className="mt-6">
          <EmptyState icon={Receipt} title="No orders yet" description="Paid, free and refunded orders for your offers will be listed here." />
        </div>
      </div>
    );
  }

  const sortLink = (k, label) => (
    <Link
      href={sortHref(k)}
      aria-label={`Sort by ${label}`}
      className={cn("inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900", sort === k && "text-brand-600")}
    >
      <ChevronsUpDown className="h-4 w-4" aria-hidden />
    </Link>
  );
  const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
        <div className="rounded-2xl border border-border bg-background p-5">
          <dt className="text-sm text-muted-foreground">Revenue</dt>
          <dd className="mt-1 text-3xl font-semibold tracking-tight">{formatInr(revenue._sum.amountInr ?? 0)}</dd>
        </div>
        <div className="rounded-2xl border border-border bg-background p-5">
          <dt className="text-sm text-muted-foreground">Paid orders</dt>
          <dd className="mt-1 text-3xl font-semibold tracking-tight">{paidCount}</dd>
        </div>
        <div className="rounded-2xl border border-border bg-background p-5">
          <dt className="text-sm text-muted-foreground">Refunded</dt>
          <dd className="mt-1 text-3xl font-semibold tracking-tight">{refunded._count}</dd>
          {refunded._count > 0 && <p className="mt-0.5 text-sm text-muted-foreground">{formatInr(refunded._sum.amountInr ?? 0)} returned</p>}
        </div>
      </dl>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <SoftForm key={q} action="/dashboard/orders" role="search" className="relative px-6 pb-5 pt-6">
          <Search className="pointer-events-none absolute left-10 top-[2.65rem] h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by buyer, email, offer or payment ID"
            aria-label="Search orders"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
          {Object.entries({ status: filter, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" })
            .filter(([, v]) => v !== "")
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
        </SoftForm>

        {rows.length === 0 ? (
          <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
            No orders match your filters.{" "}
            <Link href="/dashboard/orders" className="font-medium text-brand-600 hover:underline">
              Clear filters
            </Link>
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">
                    <span className="flex items-center gap-1">
                      Date
                      {sortLink("date", "date")}
                    </span>
                  </th>
                  <th scope="col" className={divider}>Buyer</th>
                  <th scope="col" className={divider}>Offer</th>
                  <th scope="col" className={divider}>
                    <span className="flex items-center gap-1">
                      Amount
                      {sortLink("amount", "amount")}
                    </span>
                  </th>
                  <th scope="col" className={divider}>
                    <span className="flex items-center gap-1">
                      Status
                      <details key={`status-${filter}`} className="relative">
                        <summary
                          aria-label="Filter by status"
                          className={cn(
                            "flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900 [&::-webkit-details-marker]:hidden",
                            filter && "text-brand-600"
                          )}
                        >
                          <Filter className="h-4 w-4" aria-hidden />
                        </summary>
                        <ul className="absolute left-0 top-full z-20 mt-2 w-60 rounded-xl border border-border bg-popover p-1.5 text-sm font-normal shadow-lg">
                          {FILTERS.map(([value, label]) => (
                            <li key={value || "all"}>
                              <Link href={href({ status: value, page: "" })} className={cn("block rounded-lg px-3 py-2 hover:bg-muted", filter === value && "bg-brand-50 font-semibold text-brand-700")}>
                                {label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const s = STATES[stateOf(o)];
                  return (
                    <tr key={o.id} className="border-b border-border last:border-0">
                      <td data-label="Date" className="whitespace-nowrap px-6 py-4 align-middle">{formatDateTime(o.createdAt)}</td>
                      <td data-label="Buyer" className="max-w-xs px-4 py-4 align-middle">
                        <p className="break-words font-semibold">{o.buyerName}</p>
                        <p className="break-all text-muted-foreground">{o.buyerEmail}</p>
                        <p className="text-muted-foreground">{o.buyerPhone}</p>
                      </td>
                      <td data-label="Offer" className="max-w-xs px-4 py-4 align-middle">
                        <Link href={`/dashboard/offers/${o.offer.id}`} className="break-words font-medium hover:text-brand-700 hover:underline">
                          {o.offer.title}
                        </Link>
                      </td>
                      <td data-label="Amount" className="whitespace-nowrap px-4 py-4 align-middle">
                        <p className="text-base font-semibold">{o.amountInr > 0 ? formatInr(o.amountInr) : "Free"}</p>
                        {o.couponCode && (
                          <p className="mt-0.5 text-xs text-green-700">
                            Coupon {o.couponCode} · − {formatInr(o.discountInr)}
                          </p>
                        )}
                        {o.creatorShareInr > 0 && <p className="text-xs text-muted-foreground">You earn {formatInr(o.creatorShareInr)}</p>}
                        {o.razorpayPaymentId && <p className="font-mono text-xs text-muted-foreground">{o.razorpayPaymentId}</p>}
                      </td>
                      <td data-label="Status" className="px-4 py-4 align-middle">
                        <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>{s.label}</span>
                        {canRefund && stateOf(o) === "paid" && o.razorpayPaymentId && <OwnerRefundButton orderId={o.id} label={formatInr(o.amountInr)} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pager page={current} pages={pages} total={total} pageSize={PAGE_SIZE} hrefFor={(n) => href({ page: n > 1 ? n : "" })} />
      </div>
    </div>
  );
}
