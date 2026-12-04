import Link from "next/link";
import { BadgeCheck, IndianRupee, Landmark, Percent, Send, TriangleAlert, Undo2, Wallet } from "lucide-react";
import { adminTotals } from "@/lib/admin-stats";
import { demoCreator } from "@/lib/demo/accounts";
import { ResetDemoButton } from "@/components/admin/reset-demo-button";
import { requireAdmin } from "@/lib/admin";
import { formatInr } from "@/lib/money";
import { commissionPercent, holdDays, minPayoutPaise } from "@/lib/payments";
import { keyMode, paymentsConfigured } from "@/lib/razorpay";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata = { title: "Admin" };

// One number card, like the creator dashboard's: a small label with an icon, then the figure.
function Stat({ label, value, hint, icon: Icon, href }) {
  const body = (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            <dt>{label}</dt>
          </CardTitle>
          <Icon className="h-4 w-4 text-brand-600" aria-hidden />
        </div>
      </CardHeader>
      <CardContent>
        <dd className="text-3xl font-semibold tracking-tight">{value}</dd>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block h-full transition hover:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}

export default async function AdminOverview() {
  const admin = await requireAdmin("/admin");

  const [{ sales, commission, owed, paidOut, waitingPayouts, waitingDetails, refunded }, demo] = await Promise.all([adminTotals(), demoCreator()]);

  const work = [
    waitingPayouts._count > 0 && {
      text: `${waitingPayouts._count} payout ${waitingPayouts._count === 1 ? "request" : "requests"} to send (${formatInr(waitingPayouts._sum.amountInr ?? 0)})`,
      href: "/admin/payouts",
      label: "Review payouts",
    },
    waitingDetails > 0 && {
      text: `${waitingDetails} payout ${waitingDetails === 1 ? "detail" : "details"} to verify`,
      href: "/admin/creators",
      label: "Verify details",
    },
  ].filter(Boolean);
  const razorpayOk = paymentsConfigured("live") && Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);

  return (
    <div className="mx-auto max-w-6xl">
      {work.length > 0 && (
        <section
          aria-labelledby="admin-alert"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 to-brand-700 p-6 text-white sm:p-8"
        >
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-highlight/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10">
              <TriangleAlert className="h-7 w-7 text-highlight" aria-hidden />
            </span>
            <div className="flex-1">
              <h2 id="admin-alert" className="text-xl font-semibold">Waiting for you</h2>
              <ul className="mt-1 space-y-1 text-brand-100">
                {work.map((w) => (
                  <li key={w.href}>{w.text}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-3">
              {work.map((w) => (
                <Link key={w.href} href={w.href} className={cn(buttonVariants({ variant: "secondary" }), "h-11 px-5 text-base")}>
                  {w.label}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <h1 className={cn("text-3xl font-semibold tracking-tight", work.length > 0 && "mt-8")}>Admin overview</h1>
      <p className="mt-1 text-muted-foreground">Hello {admin.name || "there"}. Here is where the platform money and work stand.</p>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Work and money owed</h2>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Payout requests waiting" value={waitingPayouts._count} hint={`${formatInr(waitingPayouts._sum.amountInr ?? 0)} to send`} icon={Send} href="/admin/payouts" />
        <Stat label="Payout details to verify" value={waitingDetails} icon={BadgeCheck} href="/admin/creators" />
        <Stat label="We owe creators" value={formatInr(owed._sum.amountInr ?? 0)} hint="Earnings not yet paid out, including the hold period" icon={Landmark} />
      </dl>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Platform totals</h2>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sales (kept)" value={formatInr(sales._sum.amountInr ?? 0)} hint={`${sales._count} paid orders`} icon={IndianRupee} />
        <Stat label="Commission earned" value={formatInr(commission._sum.commissionInr ?? 0)} hint={`${commissionPercent()}% of each sale, before Razorpay fees`} icon={Percent} />
        <Stat label="Paid out to creators" value={formatInr(paidOut._sum.amountInr ?? 0)} icon={Wallet} />
        <Stat label="Refunds" value={refunded._count} hint={`${formatInr(refunded._sum.amountInr ?? 0)} returned to buyers`} icon={Undo2} href="/admin/orders" />
      </dl>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="text-xl">Demo school</CardTitle>
          <p className="text-sm text-muted-foreground">
            The shared sample school you show to buyers. It is reset every night. Reset it by hand before a call.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Link href="/demo" className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
            Open the demo page
          </Link>
          {demo && (
            <Link href={`/c/${demo.slug}`} className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
              Demo storefront
            </Link>
          )}
          <ResetDemoButton />
        </CardContent>
      </Card>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="text-xl">Settings in use</CardTitle>
          <p className="text-sm text-muted-foreground">These come from your environment settings.</p>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border text-sm">
            {[
              ["Razorpay", paymentsConfigured("live") ? `Connected (${keyMode()} mode)` : "Not connected: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET"],
              ["Webhook secret", process.env.RAZORPAY_WEBHOOK_SECRET ? "Set" : "Missing: set RAZORPAY_WEBHOOK_SECRET"],
              ["Commission", `${commissionPercent()}% (PLATFORM_COMMISSION_PERCENT)`],
              ["Hold before withdrawal", `${holdDays()} days (PAYOUT_HOLD_DAYS)`],
              ["Smallest payout", `${formatInr(minPayoutPaise())} (MIN_PAYOUT_INR)`],
            ].map(([label, value]) => (
              <div key={label} className="grid gap-1 py-3 sm:grid-cols-[220px_1fr]">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {!razorpayOk && (
            <p className="mt-3 flex items-center gap-2 text-sm text-amber-800">
              <TriangleAlert className="h-4 w-4" aria-hidden /> Payments need both the Razorpay keys and the webhook secret.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
