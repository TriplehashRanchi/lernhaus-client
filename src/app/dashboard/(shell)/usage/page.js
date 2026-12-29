import Link from "next/link";
import { BarChart3, Receipt } from "lucide-react";
import { requireOwner } from "@/lib/auth";
import { isAcademy, site } from "@/lib/site";
import { creatorUsage } from "@/lib/creator-usage";
import { customerBill, watchHoursFor } from "@/lib/usage-pricing";
import { usagePricing } from "@/lib/usage-rates";
import { creditSummary } from "@/lib/usage-credit";
import { TopUpButton } from "@/components/dashboard/top-up-button";
import { formatInr } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Usage & billing" };

const gb = (n) => `${n < 10 ? n.toFixed(2) : n.toFixed(1)} GB`;
const hours = (seconds) => (seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${(seconds / 3600).toFixed(1)} h`);

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function PaymentsLink() {
  return (
    <Link href="/dashboard/usage/payments" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-4")}>
      <Receipt className="h-4 w-4" aria-hidden /> Payment history
    </Link>
  );
}

function Line({ label, note, help, amount, strong }) {
  return (
    <tr className={strong ? "border-t border-border bg-muted/40 text-base font-semibold" : ""}>
      <td className="px-4 py-3">
        {label}
        {note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}
        {help && <span className="mt-0.5 block text-xs font-normal text-muted-foreground/80">{help}</span>}
      </td>
      <td className="px-4 py-3 text-right tabular-nums">{formatInr(amount)}</td>
    </tr>
  );
}

export default async function UsagePage() {
  const { creator } = await requireOwner("/dashboard/usage");
  const pricing = usagePricing();
  const usage = await creatorUsage(creator, pricing);

  if (!usage.ok) {
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Usage &amp; billing</h1>
          <PaymentsLink />
        </div>
        <EmptyState
          icon={BarChart3}
          title={usage.reason === "not-configured" ? "Video is not set up" : "Usage is not available right now"}
          description={usage.reason === "not-configured" ? "Video storage has not been connected for this school yet." : "We could not read your video usage. Try again in a few minutes."}
        />
      </div>
    );
  }

  const credit = await creditSummary(creator, usage, pricing);
  const { bill } = credit;
  // What the creator sees: all-inclusive amounts. The split with our own fee is only on /admin/usage.
  const shown = customerBill(bill);
  // The platform fee still to be charged this month is not free to spend on watching.
  const feeToCome = Math.round(pricing.platformFeeInr * 100) - bill.platformFee;
  const topUp = Math.round(pricing.topUpInr * 100);
  const hasCredit = credit.paidInr > 0;
  const left = Math.max(0, credit.balanceInr);
  const leftPct = hasCredit ? Math.min(100, Math.round((left / credit.paidInr) * 100)) : 0;
  const low = hasCredit && left > 0 && credit.balanceInr < topUp * 0.2;
  const empty = credit.balanceInr <= 0;
  const month = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(usage.month);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Usage &amp; billing</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            What your videos and emails use on {site.name} and what it comes to, {month} so far (up to {formatDate(new Date())}).
          </p>
        </div>
        <PaymentsLink />
      </div>

      <section aria-label="Wallet" className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Wallet balance</p>
            <p className={`mt-1 text-3xl font-semibold tracking-tight ${empty ? "text-destructive" : ""}`}>{formatInr(credit.balanceInr)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {!hasCredit
                ? `Add ${formatInr(topUp)} to your wallet first. Your videos use it up as they are stored and watched.`
                : empty
                  ? "Your wallet is empty. Add money so your students can keep watching."
                  : `Enough for about ${Math.floor(watchHoursFor(left - feeToCome, pricing)).toLocaleString("en-IN")} more hours of students watching.`}
            </p>
          </div>
          {/* Always there, so money can be added at any time. An open link is reused until it is paid. */}
          <TopUpButton url={credit.pending?.shortUrl} label={`Add ${formatInr(credit.pending?.amountInr ?? topUp)} to wallet`} />
        </div>
        {hasCredit && (
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={leftPct} aria-valuemin={0} aria-valuemax={100} aria-label="Wallet balance left">
              <div className={`h-full rounded-full ${empty ? "bg-destructive" : low ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${leftPct}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {formatInr(credit.spentInr)} used of {formatInr(credit.paidInr)} paid{low && " · running low, add money soon"}
            </p>
          </div>
        )}
        {credit.history.length > 0 && (
          <ul className="mt-4 divide-y divide-border border-t border-border text-sm">
            {credit.history.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span className="text-muted-foreground">Paid on {formatDate(c.paidAt)}</span>
                <span className="font-medium tabular-nums">+ {formatInr(c.amountInr)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Videos" value={usage.videoCount} />
        <Stat label="Storage used" value={gb(bill.storageGb)} hint="Space taken by all your uploaded videos" />
        <Stat label="Watched this month" value={hours(usage.watchSeconds)} hint="Total time your students spent watching" />
        <Stat label="Data streamed" value={gb(bill.bandwidthGb)} hint="Video data sent to students while watching (estimated)" />
      </div>

      <section aria-label="Bill so far" className="overflow-hidden rounded-2xl border border-border bg-background">
        <h2 className="px-4 pt-4 text-lg font-semibold">Estimated bill</h2>
        <p className="px-4 pt-1 text-sm text-muted-foreground">
          All-inclusive: storing your videos, streaming them to your students, sending your emails, support and running the platform.
        </p>
        <table className="mt-2 w-full text-sm">
          <tbody className="divide-y divide-border">
            <Line label="Video storage" note={gb(bill.storageGb)} help="The space your uploaded videos take up. It stays the same until you add or delete videos." amount={shown.storage} />
            <Line label="Student watch time and service" note={`${hours(usage.watchSeconds)} watched`} help={
                pricing.platformFeeInr > 0
                  ? `Goes up as your students watch more. Includes streaming, support and a platform service charge that builds up with watch time after the first ${pricing.platformFeeAfterMinutes} minutes of the month.`
                  : "Goes up as your students watch more. Includes streaming, support and our service."
              } amount={shown.watching} />
            <Line label="Emails" note={`${usage.emails.toLocaleString("en-IN")} sent`} help={`Every email sent for your school this month: receipts, invites${isAcademy() ? ", sign-in codes" : ""} and automatic emails.`} amount={shown.email} />
            <Line label="Total this month" amount={shown.total} strong />
          </tbody>
        </table>
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          This is an estimate that grows as your students watch. Streaming is worked out from the time watched, so the final invoice can differ a little.
        </p>
      </section>
    </div>
  );
}
