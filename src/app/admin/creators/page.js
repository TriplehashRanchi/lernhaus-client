import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatDate, formatDateTime } from "@/lib/dates";
import { revealPayoutAccount } from "@/lib/payout-reveal";
import { AccountDecision } from "@/components/admin/admin-actions";
import { DemoBadge } from "@/components/admin/demo-badge";
import { cn } from "@/lib/utils";
import { notFound } from "next/navigation";
import { isAcademy } from "@/lib/site";

export const metadata = { title: "Payout details · Admin" };

const STATUS = {
  PENDING: { label: "Waiting", cls: "bg-amber-100 text-amber-800" },
  VERIFIED: { label: "Verified", cls: "bg-green-600 text-white" },
  REJECTED: { label: "Rejected", cls: "bg-red-100 text-red-700" },
};
const FILTERS = [
  ["", "Waiting for verification"],
  ["all", "All"],
];
const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

function Detail({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="w-36 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{value ?? "—"}</dd>
    </div>
  );
}

export default async function AdminCreators({ searchParams }) {
  // Payouts exist only on the marketplace: an academy is paid straight into its own gateway.
  if (isAcademy()) notFound();
  await requireAdmin("/admin/creators");
  const sp = await searchParams;
  const showAll = sp?.show === "all";

  const accounts = await db.payoutAccount.findMany({
    where: showAll ? {} : { status: "PENDING" },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { creator: { select: { displayName: true, slug: true, isDemo: true, user: { select: { email: true, name: true } } } } },
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Payout details</h1>

      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => {
          const active = (showAll ? "all" : "") === value;
          return (
            <Link
              key={value || "waiting"}
              href={value ? `/admin/creators?show=${value}` : "/admin/creators"}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm transition",
                active ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      <section aria-label="Payout details" className="overflow-hidden rounded-2xl border border-border bg-background">
        {accounts.length === 0 ? (
          <p className="flex flex-col items-center gap-2 px-6 py-14 text-center text-sm text-muted-foreground">
            <BadgeCheck className="h-6 w-6 text-slate-400" aria-hidden />
            Nothing is waiting for verification.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">Creator</th>
                  <th scope="col" className={divider}>Bank or UPI details</th>
                  <th scope="col" className={divider}>Status</th>
                  <th scope="col" className={divider}>Decision</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => {
                  const d = revealPayoutAccount(a);
                  const s = STATUS[a.status];
                  return (
                    <tr key={a.id} aria-label={`Payout details of ${a.creator.displayName}`} className="border-b border-border align-top last:border-0">
                      <td className="max-w-xs px-6 py-5">
                        <p className="break-words text-base font-semibold">
                          {a.creator.displayName}
                          {a.creator.isDemo && <DemoBadge />}
                        </p>
                        <p className="break-all text-muted-foreground">{a.creator.user.email}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Updated {formatDateTime(a.updatedAt)}</p>
                      </td>
                      <td className="px-4 py-5">
                        <dl className="space-y-1">
                          <Detail label="Name on account" value={d.legalName} />
                          <Detail label="Account name" value={a.creator.user.name} />
                          <Detail label="PAN" value={d.pan} />
                          <Detail label="Account no." value={d.accountNumber} />
                          <Detail label="IFSC" value={d.ifsc} />
                          <Detail label="UPI" value={d.upiId} />
                        </dl>
                      </td>
                      <td className="px-4 py-5">
                        <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>{s.label}</span>
                        {a.statusNote && <p className="mt-2 max-w-[14rem] text-xs text-red-700">Note to creator: {a.statusNote}</p>}
                      </td>
                      <td className="min-w-[14rem] px-4 py-5">
                        {a.status === "PENDING" && <AccountDecision creatorId={a.creatorId} status="PENDING" demo={a.creator.isDemo} />}
                        {a.status === "VERIFIED" && (
                          <div className="space-y-2">
                            <p className="text-sm text-muted-foreground">Verified{a.verifiedAt ? ` on ${formatDate(a.verifiedAt)}` : ""}. Nothing to do.</p>
                            <AccountDecision creatorId={a.creatorId} status="VERIFIED" />
                          </div>
                        )}
                        {a.status === "REJECTED" && <span className="text-muted-foreground">Waiting for the creator to fix it</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
