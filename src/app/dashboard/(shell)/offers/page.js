import Link from "next/link";
import { ChevronsUpDown, Filter, Plus, Search, Tag } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { OfferRowActions } from "@/components/offers/row-actions";
import { LastUpdated, RefreshButton } from "@/components/offers/refresh-bar";
import { cn } from "@/lib/utils";

export const metadata = { title: "Offers" };

const STATUS = {
  PUBLISHED: { label: "Active", cls: "bg-green-600 text-white" },
  DRAFT: { label: "Draft", cls: "bg-slate-200 text-slate-700" },
  ARCHIVED: { label: "Archived", cls: "bg-amber-100 text-amber-800" },
};
const SORTS = ["price", "students", "created"];

// "12 Nov, 2026"
function formatDate(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  return `${parts.day} ${parts.month}, ${parts.year}`;
}

const one = (v) => (typeof v === "string" ? v : "");
const rupees = (v) => (/^\d{1,7}$/.test(one(v)) ? parseInt(v, 10) : null);

export default async function OffersPage({ searchParams }) {
  const { creator } = await requireCreator("/dashboard/offers");
  const sp = await searchParams;

  const q = one(sp.q).trim().slice(0, 100);
  const showFree = sp.free === "1";
  const status = ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(sp.status) ? sp.status : "";
  const minPrice = rupees(sp.minPrice);
  const maxPrice = rupees(sp.maxPrice);
  const sort = SORTS.includes(sp.sort) ? sp.sort : "created";
  const dir = sp.dir === "asc" ? "asc" : "desc";

  // Builds a link to this page with some of the current choices changed.
  const current = { q, free: showFree ? "1" : "", status, minPrice: minPrice ?? "", maxPrice: maxPrice ?? "", sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" };
  const href = (changes = {}) => {
    const merged = { ...current, ...changes };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v !== "" && v != null) params.set(k, String(v));
    return `/dashboard/offers${params.size ? `?${params}` : ""}`;
  };
  const sortHref = (key) => href({ sort: key, dir: sort === key && dir === "asc" ? "desc" : "asc" });

  const priceWhere = {
    ...(minPrice != null ? { gte: minPrice * 100 } : {}),
    ...(maxPrice != null ? { lte: maxPrice * 100 } : {}),
  };
  const [rows, total, hiddenFree] = await Promise.all([
    db.offer.findMany({
      where: {
        creatorId: creator.id,
        ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
        ...(status ? { status } : {}),
        ...(showFree ? {} : { type: { not: "FREE" } }),
        ...(Object.keys(priceWhere).length ? { priceInr: priceWhere } : {}),
      },
      include: { _count: { select: { orders: { where: { status: "PAID" } } } } },
    }),
    db.offer.count({ where: { creatorId: creator.id } }),
    showFree ? Promise.resolve(0) : db.offer.count({ where: { creatorId: creator.id, type: "FREE" } }),
  ]);

  const offers = rows
    .map((o) => ({ ...o, students: o._count.orders }))
    .sort((a, b) => {
      const key = sort === "price" ? "priceInr" : sort === "students" ? "students" : "createdAt";
      const av = a[key] instanceof Date ? a[key].getTime() : a[key];
      const bv = b[key] instanceof Date ? b[key].getTime() : b[key];
      return dir === "asc" ? av - bv : bv - av;
    });

  const generatedAt = new Date().toISOString();
  const filtered = Boolean(q || status || minPrice != null || maxPrice != null);

  const createButton = (
    <Link href="/dashboard/offers/new" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-sm font-semibold")}>
      <Plus aria-hidden /> Create offer
    </Link>
  );

  if (total === 0) {
    return (
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl font-semibold tracking-tight">Offers</h1>
        <div className="mt-6">
          <EmptyState
            icon={Tag}
            title="No offers yet"
            description="An offer is what people buy: a price, a sales page and the courses it unlocks. Create one, then add your courses to it."
            action={createButton}
          />
        </div>
      </div>
    );
  }

  const hidden = hiddenFree > 0 && (
    <p className="border-t border-border px-6 py-3.5 text-sm text-muted-foreground">
      {hiddenFree} free {hiddenFree === 1 ? "offer is" : "offers are"} hidden.{" "}
      <Link href={href({ free: "1" })} className="font-medium text-brand-600 hover:underline">
        Show free offers
      </Link>
    </p>
  );

  const sortLink = (k, label) => (
    <Link
      href={sortHref(k)}
      aria-label={`Sort by ${label}`}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900",
        sort === k && "text-brand-600"
      )}
    >
      <ChevronsUpDown className="h-4 w-4" aria-hidden />
    </Link>
  );

  return (
    <div className="mx-auto max-w-7xl overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-4 pt-6">
        <div>
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-2xl font-semibold tracking-tight">Offers</h1>
            <Link
              href={href({ free: showFree ? "" : "1" })}
              role="switch"
              aria-checked={showFree}
              className="flex items-center gap-2.5 text-sm text-muted-foreground"
            >
              <span
                aria-hidden
                className={cn("relative inline-block h-6 w-11 rounded-full transition", showFree ? "bg-brand-600" : "bg-slate-300")}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all",
                    showFree ? "left-[1.375rem]" : "left-0.5"
                  )}
                />
              </span>
              Show free offers
            </Link>
          </div>
          <LastUpdated at={generatedAt} />
        </div>
        <div className="flex items-center gap-3">
          {createButton}
          <RefreshButton />
        </div>
      </div>

      <form action="/dashboard/offers" role="search" className="relative px-6 pb-5">
        <Search className="pointer-events-none absolute left-10 top-[1.4rem] h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search by offer title"
          aria-label="Search offers"
          className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
        />
        {Object.entries({ free: showFree ? "1" : "", status, minPrice: minPrice ?? "", maxPrice: maxPrice ?? "", sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" })
          .filter(([, v]) => v !== "")
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
      </form>

      {offers.length === 0 ? (
        <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
          {filtered || hiddenFree > 0 ? "No offers match your filters." : "No offers to show."}{" "}
          {filtered && (
            <Link href="/dashboard/offers" className="font-medium text-brand-600 hover:underline">
              Clear filters
            </Link>
          )}
        </p>
      ) : (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-base">
                <th scope="col" className="px-6 py-5 font-semibold">Title</th>
                <th scope="col" className="relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border">
                  <span className="flex items-center gap-1">
                    Price
                    {sortLink("price", "price")}
                    <details key={`price-${minPrice ?? ""}-${maxPrice ?? ""}`} className="relative">
                      <summary
                        aria-label="Filter by price"
                        className={cn(
                          "flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900 [&::-webkit-details-marker]:hidden",
                          (minPrice != null || maxPrice != null) && "text-brand-600"
                        )}
                      >
                        <Filter className="h-4 w-4" aria-hidden />
                      </summary>
                      <form
                        action="/dashboard/offers"
                        className="absolute left-0 top-full z-20 mt-2 w-64 space-y-3 rounded-xl border border-border bg-popover p-4 text-sm font-normal shadow-lg"
                      >
                        <p className="font-semibold">Price range (₹)</p>
                        <div className="flex items-center gap-2">
                          <input name="minPrice" defaultValue={minPrice ?? ""} inputMode="numeric" placeholder="Min" aria-label="Minimum price" className="h-10 w-full rounded-lg border border-border px-3 outline-none focus:border-ring" />
                          <span>–</span>
                          <input name="maxPrice" defaultValue={maxPrice ?? ""} inputMode="numeric" placeholder="Max" aria-label="Maximum price" className="h-10 w-full rounded-lg border border-border px-3 outline-none focus:border-ring" />
                        </div>
                        {Object.entries({ q, free: showFree ? "1" : "", status, sort: sp.sort ? sort : "", dir: sp.dir ? dir : "" })
                          .filter(([, v]) => v !== "")
                          .map(([k, v]) => (
                            <input key={k} type="hidden" name={k} value={v} />
                          ))}
                        <div className="flex items-center justify-between">
                          <Link href={href({ minPrice: "", maxPrice: "" })} className="text-muted-foreground hover:underline">
                            Clear
                          </Link>
                          <button type="submit" className="h-9 rounded-lg bg-slate-900 px-4 font-semibold text-white hover:bg-slate-800">
                            Apply
                          </button>
                        </div>
                      </form>
                    </details>
                  </span>
                </th>
                <th scope="col" className="relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border">
                  <span className="flex items-center gap-1">
                    Active Users
                    {sortLink("students", "active users")}
                  </span>
                </th>
                <th scope="col" className="relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border">
                  <span className="flex items-center gap-1">
                    Start Date
                    {sortLink("created", "start date")}
                  </span>
                </th>
                <th scope="col" className="relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border">
                  <span className="flex items-center gap-1">
                    Status
                    <details key={`status-${status}`} className="relative">
                      <summary
                        aria-label="Filter by status"
                        className={cn(
                          "flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded text-slate-500 hover:bg-muted hover:text-slate-900 [&::-webkit-details-marker]:hidden",
                          status && "text-brand-600"
                        )}
                      >
                        <Filter className="h-4 w-4" aria-hidden />
                      </summary>
                      <ul className="absolute left-0 top-full z-20 mt-2 w-44 rounded-xl border border-border bg-popover p-1.5 text-sm font-normal shadow-lg">
                        {[["", "All statuses"], ["PUBLISHED", "Active"], ["DRAFT", "Draft"], ["ARCHIVED", "Archived"]].map(([value, label]) => (
                          <li key={value || "all"}>
                            <Link
                              href={href({ status: value })}
                              className={cn("block rounded-lg px-3 py-2 hover:bg-muted", status === value && "bg-brand-50 font-semibold text-brand-700")}
                            >
                              {label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </span>
                </th>
                <th scope="col" className="relative px-6 py-5 text-right font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {offers.map((o) => {
                const s = STATUS[o.status];
                return (
                  <tr key={o.id} className="border-b border-border last:border-0">
                    <td className="max-w-md px-6 py-5 align-middle">
                      <Link
                        href={`/dashboard/offers/${o.id}`}
                        className="text-lg font-semibold leading-snug text-foreground hover:text-brand-700 hover:underline"
                      >
                        {o.title}
                      </Link>
                      <p className="mt-1 break-all text-sm text-muted-foreground">offer id: {o.id}</p>
                    </td>
                    <td className="px-4 py-5 align-middle">
                      <p className="text-lg font-semibold">{o.type === "FREE" ? "Free" : formatInr(o.priceInr)}</p>
                      <p className="text-sm text-muted-foreground">{o.type === "FREE" ? "free" : "onetime"}</p>
                    </td>
                    <td className="px-4 py-5 align-middle text-base">{o.students}</td>
                    <td className="px-4 py-5 align-middle text-base">{formatDate(o.createdAt)}</td>
                    <td className="px-4 py-5 align-middle">
                      <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>
                        {s.label}
                      </span>
                    </td>
                    <td className="px-6 py-5 align-middle">
                      <OfferRowActions
                        id={o.id}
                        title={o.title}
                        status={o.status}
                        path={`/c/${creator.slug}/${o.slug}`}
                        canDelete={o.status === "DRAFT" && o.students === 0}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {hidden}
    </div>
  );
}
