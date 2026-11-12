import Link from "next/link";
import { Plus, Search, Tag } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { OfferRowActions } from "@/components/offers/row-actions";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Offers" };

const statusLabel = { DRAFT: "Draft", PUBLISHED: "Active", ARCHIVED: "Archived" };
const statusVariant = { DRAFT: "secondary", PUBLISHED: "default", ARCHIVED: "outline" };
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default async function OffersPage({ searchParams }) {
  const { creator } = await requireCreator("/dashboard/offers");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const hideFree = sp.hideFree === "1";

  const offers = await db.offer.findMany({
    where: {
      creatorId: creator.id,
      ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
      ...(hideFree ? { type: { not: "FREE" } } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { orders: { where: { status: "PAID" } } } } },
  });
  const total = await db.offer.count({ where: { creatorId: creator.id } });

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  const toggleParams = new URLSearchParams(params);
  if (!hideFree) toggleParams.set("hideFree", "1");
  const toggleHref = `/dashboard/offers${toggleParams.size ? `?${toggleParams}` : ""}`;

  const newButton = (
    <Link href="/dashboard/offers/new" className={buttonVariants({ size: "lg" })}>
      <Plus aria-hidden /> Create offer
    </Link>
  );

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">Offers</h1>
          {total > 0 && (
            <Link
              href={toggleHref}
              role="switch"
              aria-checked={hideFree}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <span
                aria-hidden
                className={cn(
                  "relative inline-block h-5 w-9 rounded-full transition",
                  hideFree ? "bg-brand-600" : "bg-border"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all",
                    hideFree ? "left-[1.1rem]" : "left-0.5"
                  )}
                />
              </span>
              Hide free offers
            </Link>
          )}
        </div>
        {total > 0 && newButton}
      </div>

      {total === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Tag}
            title="No offers yet"
            description="An offer is what people buy: a price, a sales page and the courses it unlocks. Create one, then add your courses to it."
            action={newButton}
          />
        </div>
      ) : (
        <>
          <form action="/dashboard/offers" role="search" className="relative mt-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by offer title"
              aria-label="Search offers"
              className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
            />
            {hideFree && <input type="hidden" name="hideFree" value="1" />}
          </form>

          <div className="mt-4 rounded-xl border border-border bg-background">
            {offers.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                No offers match your filters.{" "}
                <Link href="/dashboard/offers" className="font-medium text-brand-600 hover:underline">
                  Clear filters
                </Link>
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead className="text-right">Active students</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offers.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="max-w-xs whitespace-normal">
                        <Link
                          href={`/dashboard/offers/${o.id}`}
                          className="font-semibold text-foreground hover:text-brand-700 hover:underline"
                        >
                          {o.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">/{o.slug}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold">{o.type === "FREE" ? "Free" : formatInr(o.priceInr)}</p>
                        <p className="text-xs text-muted-foreground">{o.type === "FREE" ? "free" : "one-time"}</p>
                      </TableCell>
                      <TableCell className="text-right">{o._count.orders}</TableCell>
                      <TableCell>{dateFmt.format(o.createdAt)}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant[o.status]}>{statusLabel[o.status]}</Badge>
                      </TableCell>
                      <TableCell>
                        <OfferRowActions
                          id={o.id}
                          title={o.title}
                          status={o.status}
                          path={`/c/${creator.slug}/${o.slug}`}
                          canDelete={o.status === "DRAFT" && o._count.orders === 0}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
