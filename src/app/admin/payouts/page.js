import { Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { revealPayoutAccount } from "@/lib/payout-reveal";
import { PayoutDecision } from "@/components/admin/admin-actions";
import { DemoBadge } from "@/components/admin/demo-badge";
import { cn } from "@/lib/utils";
import { notFound } from "next/navigation";
import { isAcademy } from "@/lib/site";

export const metadata = { title: "Payouts · Admin" };

const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

function Detail({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{value ?? "—"}</dd>
    </div>
  );
}

export default async function AdminPayouts() {
  // Payouts exist only on the marketplace: an academy is paid straight into its own gateway.
  if (isAcademy()) notFound();
  await requireAdmin("/admin/payouts");

  const [waiting, done] = await Promise.all([
    db.payout.findMany({
      where: { status: "REQUESTED" },
      orderBy: { requestedAt: "asc" },
      include: { creator: { select: { displayName: true, isDemo: true, user: { select: { email: true } }, payoutAccount: true } } },
    }),
    db.payout.findMany({
      where: { status: { not: "REQUESTED" } },
      orderBy: { decidedAt: "desc" },
      take: 30,
      include: { creator: { select: { displayName: true, isDemo: true } } },
    }),
  ]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Payouts</h1>

      <section aria-label="Waiting payouts" className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center gap-3 px-6 pb-4 pt-6">
          <h2 className="text-lg font-semibold">Waiting to be sent</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-700">{waiting.length}</span>
        </div>
        {waiting.length === 0 ? (
          <p className="flex flex-col items-center gap-2 border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
            <Wallet className="h-6 w-6 text-slate-400" aria-hidden />
            No payouts are waiting.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">Creator</th>
                  <th scope="col" className={divider}>Amount</th>
                  <th scope="col" className={divider}>Bank or UPI details</th>
                  <th scope="col" className={divider}>Send it, then record it</th>
                </tr>
              </thead>
              <tbody>
                {waiting.map((p) => {
                  const d = revealPayoutAccount(p.creator.payoutAccount);
                  return (
                    <tr key={p.id} aria-label={`Payout for ${p.creator.displayName}`} className="border-b border-border align-top last:border-0">
                      <td className="max-w-xs px-6 py-5">
                        <p className="break-words text-base font-semibold">
                          {p.creator.displayName}
                          {p.creator.isDemo && <DemoBadge />}
                        </p>
                        <p className="break-all text-muted-foreground">{p.creator.user.email}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Requested {formatDateTime(p.requestedAt)}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 text-xl font-semibold">{formatInr(p.amountInr)}</td>
                      <td className="min-w-[18rem] px-4 py-5">
                        <dl className="space-y-1">
                          <Detail label="Name" value={d?.legalName} />
                          <Detail label="PAN" value={d?.pan} />
                          <Detail label="Account no." value={d?.accountNumber} />
                          <Detail label="IFSC" value={d?.ifsc} />
                          <Detail label="UPI" value={d?.upiId} />
                          <Detail label="Verified" value={p.creator.payoutAccount?.status === "VERIFIED" ? "Yes" : "No"} />
                        </dl>
                      </td>
                      <td className="min-w-[15rem] px-4 py-5">
                        <PayoutDecision payoutId={p.id} demo={p.creator.isDemo} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Handled payouts" className="overflow-hidden rounded-2xl border border-border bg-background">
        <h2 className="px-6 pb-4 pt-6 text-lg font-semibold">Recently handled</h2>
        {done.length === 0 ? (
          <p className="border-t border-border px-6 py-10 text-center text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">Handled</th>
                  <th scope="col" className={divider}>Creator</th>
                  <th scope="col" className={divider}>Amount</th>
                  <th scope="col" className={divider}>Status</th>
                  <th scope="col" className={divider}>Reference or reason</th>
                </tr>
              </thead>
              <tbody>
                {done.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="whitespace-nowrap px-6 py-4">{formatDateTime(p.decidedAt ?? p.requestedAt)}</td>
                    <td className="px-4 py-4">
                      {p.creator.displayName}
                      {p.creator.isDemo && <DemoBadge />}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-semibold">{formatInr(p.amountInr)}</td>
                    <td className="px-4 py-4">
                      <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", p.status === "PAID" ? "bg-green-600 text-white" : "bg-red-100 text-red-700")}>
                        {p.status === "PAID" ? "Paid" : "Rejected"}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-muted-foreground">{p.status === "PAID" ? p.reference : p.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
