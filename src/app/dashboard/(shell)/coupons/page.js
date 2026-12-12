import { TicketPercent } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { couponLabel } from "@/lib/coupons";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { CreateCouponButton } from "@/components/coupons/coupon-dialog";
import { CouponActions } from "@/components/coupons/coupon-actions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Coupons" };

const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

// Where a coupon stands right now.
function statusOf(c, now) {
  if (!c.active) return { label: "Paused", cls: "bg-slate-200 text-slate-700" };
  if (c.startsAt && c.startsAt > now) return { label: "Scheduled", cls: "bg-sky-100 text-sky-800" };
  if (c.expiresAt && c.expiresAt <= now) return { label: "Expired", cls: "bg-amber-100 text-amber-800" };
  if (c.maxUses != null && c.usedCount >= c.maxUses) return { label: "Used up", cls: "bg-amber-100 text-amber-800" };
  return { label: "Active", cls: "bg-green-600 text-white" };
}

export default async function CouponsPage() {
  const { creator } = await requireModule("coupons", "/dashboard/coupons");
  const now = new Date();

  const [coupons, offers, savings] = await Promise.all([
    db.coupon.findMany({
      where: { creatorId: creator.id },
      orderBy: { createdAt: "desc" },
      include: { offers: { include: { offer: { select: { title: true } } } } },
    }),
    db.offer.findMany({
      where: { creatorId: creator.id, status: { not: "ARCHIVED" }, type: { not: "FREE" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
    }),
    // What buyers saved with coupons on purchases that went through (refunds left out).
    db.order.groupBy({ by: ["couponId"], where: { status: "PAID", couponId: { not: null }, offer: { creatorId: creator.id } }, _sum: { discountInr: true } }),
  ]);
  const saved = new Map(savings.map((s) => [s.couponId, s._sum.discountInr ?? 0]));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Coupons</h1>
        <CreateCouponButton offers={offers} creator={{ name: creator.displayName, avatarUrl: creator.avatarUrl }} />
      </div>

      {coupons.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="No coupons yet"
          description="Create a discount code, like LAUNCH20, for a launch offer or early-bird price. Buyers enter it at checkout."
        />
      ) : (
        <section aria-label="Coupons" className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="overflow-x-auto">
            <table className="stack-table w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">Code</th>
                  <th scope="col" className={divider}>Works on</th>
                  <th scope="col" className={divider}>Used</th>
                  <th scope="col" className={divider}>Valid</th>
                  <th scope="col" className={divider}>Status</th>
                  <th scope="col" className={cn(divider, "text-right")}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => {
                  const s = statusOf(c, now);
                  return (
                    <tr key={c.id} className="border-b border-border align-top last:border-0">
                      <td className="px-6 py-4">
                        <p className="font-mono text-base font-semibold tracking-wide">{c.code}</p>
                        <p className="mt-0.5 text-muted-foreground">{couponLabel(c)}</p>
                      </td>
                      <td data-label="Works on" className="max-w-xs px-4 py-4">
                        {c.allOffers ? (
                          <span>All paid offers</span>
                        ) : (
                          <span className="break-words">{c.offers.map((o) => o.offer.title).join(", ")}</span>
                        )}
                      </td>
                      <td data-label="Used" className="whitespace-nowrap px-4 py-4">
                        <p className="font-medium">
                          {c.usedCount}
                          {c.maxUses != null ? ` / ${c.maxUses}` : ""}
                        </p>
                        {saved.get(c.id) > 0 && <p className="mt-0.5 text-xs text-muted-foreground">Buyers saved {formatInr(saved.get(c.id))}</p>}
                      </td>
                      <td data-label="Valid" className="whitespace-nowrap px-4 py-4">
                        <p>{c.startsAt ? `From ${formatDateTime(c.startsAt)}` : "From creation"}</p>
                        <p className="mt-0.5 text-muted-foreground">{c.expiresAt ? `Until ${formatDateTime(c.expiresAt)}` : "Never expires"}</p>
                      </td>
                      <td data-label="Status" className="px-4 py-4">
                        <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>{s.label}</span>
                      </td>
                      <td className="px-4 py-4">
                        <CouponActions coupon={{ id: c.id, code: c.code, active: c.active, usedCount: c.usedCount }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
