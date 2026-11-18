import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { revealPayoutAccount } from "@/lib/payout-reveal";
import { PayoutDecision } from "@/components/admin/admin-actions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Payouts · Admin" };

function Detail({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-all font-medium">{value ?? "—"}</dd>
    </div>
  );
}

export default async function AdminPayouts() {
  await requireAdmin("/admin/payouts");

  const [waiting, done] = await Promise.all([
    db.payout.findMany({
      where: { status: "REQUESTED" },
      orderBy: { requestedAt: "asc" },
      include: { creator: { select: { displayName: true, user: { select: { email: true } }, payoutAccount: true } } },
    }),
    db.payout.findMany({
      where: { status: { not: "REQUESTED" } },
      orderBy: { decidedAt: "desc" },
      take: 30,
      include: { creator: { select: { displayName: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Payouts</h1>

      <section aria-label="Waiting payouts" className="space-y-4">
        <h2 className="text-lg font-semibold">Waiting to be sent ({waiting.length})</h2>
        {waiting.length === 0 && <p className="rounded-2xl border border-dashed border-border bg-background px-6 py-10 text-center text-sm text-muted-foreground">No payouts are waiting.</p>}
        {waiting.map((p) => {
          const d = revealPayoutAccount(p.creator.payoutAccount);
          return (
            <article key={p.id} aria-label={`Payout for ${p.creator.displayName}`} className="rounded-2xl border border-border bg-background p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{p.creator.displayName}</p>
                  <p className="text-sm text-muted-foreground">
                    {p.creator.user.email} · requested {formatDateTime(p.requestedAt)}
                  </p>
                </div>
                <p className="text-2xl font-semibold">{formatInr(p.amountInr)}</p>
              </div>
              <dl className="mt-4 grid gap-1.5 rounded-xl bg-muted/50 p-4 text-sm sm:grid-cols-2">
                <Detail label="Name" value={d?.legalName} />
                <Detail label="PAN" value={d?.pan} />
                <Detail label="Account no." value={d?.accountNumber} />
                <Detail label="IFSC" value={d?.ifsc} />
                <Detail label="UPI" value={d?.upiId} />
                <Detail label="Verified" value={p.creator.payoutAccount?.status === "VERIFIED" ? "Yes" : "No"} />
              </dl>
              <div className="mt-4">
                <PayoutDecision payoutId={p.id} />
              </div>
            </article>
          );
        })}
      </section>

      <section aria-label="Handled payouts" className="overflow-hidden rounded-2xl border border-border bg-background">
        <h2 className="px-6 pb-4 pt-6 text-lg font-semibold">Recently handled</h2>
        {done.length === 0 ? (
          <p className="border-t border-border px-6 py-10 text-center text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-6 py-3 font-semibold">Handled</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Creator</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Amount</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Reference or reason</th>
                </tr>
              </thead>
              <tbody>
                {done.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="whitespace-nowrap px-6 py-3.5">{formatDateTime(p.decidedAt ?? p.requestedAt)}</td>
                    <td className="px-4 py-3.5">{p.creator.displayName}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold">{formatInr(p.amountInr)}</td>
                    <td className="px-4 py-3.5">
                      <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", p.status === "PAID" ? "bg-green-600 text-white" : "bg-red-100 text-red-700")}>
                        {p.status === "PAID" ? "Paid" : "Rejected"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{p.status === "PAID" ? p.reference : p.note}</td>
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
