import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatInr } from "@/lib/money";
import { commissionPercent, holdDays, minPayoutPaise } from "@/lib/payments";
import { keyMode, paymentsConfigured } from "@/lib/razorpay";

export const metadata = { title: "Admin" };

function Stat({ label, value, hint, href }) {
  const body = (
    <div className="h-full rounded-2xl border border-border bg-background p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tracking-tight">{value}</dd>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block transition hover:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}

export default async function AdminOverview() {
  await requireAdmin("/admin");

  const [sales, commission, owed, paidOut, waitingPayouts, waitingDetails, refunded] = await Promise.all([
    db.order.aggregate({ where: { status: "PAID", amountInr: { gt: 0 } }, _sum: { amountInr: true }, _count: true }),
    db.order.aggregate({ where: { status: "PAID" }, _sum: { commissionInr: true } }),
    // The ledger holds what we owe creators: sales minus refunds minus payouts.
    db.ledgerEntry.aggregate({ _sum: { amountInr: true } }),
    db.payout.aggregate({ where: { status: "PAID" }, _sum: { amountInr: true } }),
    db.payout.aggregate({ where: { status: "REQUESTED" }, _sum: { amountInr: true }, _count: true }),
    db.payoutAccount.count({ where: { status: "PENDING" } }),
    db.order.aggregate({ where: { status: "REFUNDED" }, _sum: { amountInr: true }, _count: true }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Admin overview</h1>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Payout requests waiting" value={waitingPayouts._count} hint={`${formatInr(waitingPayouts._sum.amountInr ?? 0)} to send`} href="/admin/payouts" />
        <Stat label="Payout details to verify" value={waitingDetails} href="/admin/creators" />
        <Stat label="We owe creators" value={formatInr(owed._sum.amountInr ?? 0)} hint="Earnings not yet paid out, including the hold period" />
        <Stat label="Sales (kept)" value={formatInr(sales._sum.amountInr ?? 0)} hint={`${sales._count} paid orders`} />
        <Stat label="Commission earned" value={formatInr(commission._sum.commissionInr ?? 0)} hint={`${commissionPercent()}% of each sale, before Razorpay fees`} />
        <Stat label="Paid out to creators" value={formatInr(paidOut._sum.amountInr ?? 0)} />
        <Stat label="Refunds" value={refunded._count} hint={`${formatInr(refunded._sum.amountInr ?? 0)} returned to buyers`} href="/admin/orders" />
      </dl>

      <section className="rounded-2xl border border-border bg-background p-5">
        <h2 className="text-lg font-semibold">Settings in use</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[220px_1fr]">
          <dt className="text-muted-foreground">Razorpay</dt>
          <dd>{paymentsConfigured() ? `Connected (${keyMode()} mode)` : "Not connected: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET"}</dd>
          <dt className="text-muted-foreground">Webhook secret</dt>
          <dd>{process.env.RAZORPAY_WEBHOOK_SECRET ? "Set" : "Missing: set RAZORPAY_WEBHOOK_SECRET"}</dd>
          <dt className="text-muted-foreground">Commission</dt>
          <dd>{commissionPercent()}% (PLATFORM_COMMISSION_PERCENT)</dd>
          <dt className="text-muted-foreground">Hold before withdrawal</dt>
          <dd>{holdDays()} days (PAYOUT_HOLD_DAYS)</dd>
          <dt className="text-muted-foreground">Smallest payout</dt>
          <dd>{formatInr(minPayoutPaise())} (MIN_PAYOUT_INR)</dd>
        </dl>
      </section>
    </div>
  );
}
