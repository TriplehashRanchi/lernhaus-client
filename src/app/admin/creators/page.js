import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { revealPayoutAccount } from "@/lib/payout-reveal";
import { AccountDecision } from "@/components/admin/admin-actions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Payout details · Admin" };

const STATUS = {
  PENDING: { label: "Waiting", cls: "bg-amber-100 text-amber-800" },
  VERIFIED: { label: "Verified", cls: "bg-green-600 text-white" },
  REJECTED: { label: "Rejected", cls: "bg-red-100 text-red-700" },
};

function Detail({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-all font-medium">{value ?? "—"}</dd>
    </div>
  );
}

export default async function AdminCreators({ searchParams }) {
  await requireAdmin("/admin/creators");
  const sp = await searchParams;
  const showAll = sp?.show === "all";

  const accounts = await db.payoutAccount.findMany({
    where: showAll ? {} : { status: "PENDING" },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { creator: { select: { displayName: true, slug: true, user: { select: { email: true, name: true } } } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Payout details</h1>
        <nav aria-label="Filter" className="flex gap-2">
          {[
            ["", "Waiting for verification"],
            ["all", "All"],
          ].map(([value, label]) => (
            <Link
              key={value || "waiting"}
              href={value ? `/admin/creators?show=${value}` : "/admin/creators"}
              aria-current={(showAll ? "all" : "") === value ? "page" : undefined}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm", (showAll ? "all" : "") === value ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-border text-muted-foreground hover:bg-muted")}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      {accounts.length === 0 && <p className="rounded-2xl border border-dashed border-border bg-background px-6 py-10 text-center text-sm text-muted-foreground">Nothing is waiting for verification.</p>}

      {accounts.map((a) => {
        const d = revealPayoutAccount(a);
        const s = STATUS[a.status];
        return (
          <article key={a.id} aria-label={`Payout details of ${a.creator.displayName}`} className="rounded-2xl border border-border bg-background p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold">{a.creator.displayName}</p>
                <p className="text-sm text-muted-foreground">
                  {a.creator.user.email} · updated {formatDateTime(a.updatedAt)}
                </p>
              </div>
              <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", s.cls)}>{s.label}</span>
            </div>
            <dl className="mt-4 grid gap-1.5 rounded-xl bg-muted/50 p-4 text-sm sm:grid-cols-2">
              <Detail label="Name on account" value={d.legalName} />
              <Detail label="Account name" value={a.creator.user.name} />
              <Detail label="PAN" value={d.pan} />
              <Detail label="Account no." value={d.accountNumber} />
              <Detail label="IFSC" value={d.ifsc} />
              <Detail label="UPI" value={d.upiId} />
            </dl>
            {a.statusNote && <p className="mt-3 text-sm text-red-700">Note to creator: {a.statusNote}</p>}
            {a.status !== "REJECTED" && (
              <div className="mt-4">
                <AccountDecision creatorId={a.creatorId} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
