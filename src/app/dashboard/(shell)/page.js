import Link from "next/link";
import { ArrowRight, Check, GraduationCap, IndianRupee, ShoppingBag, TriangleAlert, Users, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { RANGES, loadDashboardStats, percentChange } from "@/lib/dashboard-stats";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { TrendChart } from "@/components/dashboard/charts";
import { ChartTable, RangeTabs, RankBars, StatCard } from "@/components/dashboard/widgets";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

// "25 Nov" from "2026-11-25".
const day = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const plural = (n, one, many) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

// The setup list, shown until every step is done.
function SetupChecklist({ steps }) {
  const completed = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Finish setting up</CardTitle>
        <p className="text-sm text-muted-foreground">
          {completed} out of {steps.length} steps completed
        </p>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed} aria-label="Setup progress" className="mt-2 h-2 rounded-full bg-muted">
          <div className="h-2 rounded-full bg-brand-600 transition-all" style={{ width: `${(completed / steps.length) * 100}%` }} />
        </div>
      </CardHeader>
      <CardContent>
        <ol className="divide-y divide-border">
          {steps.map((s, i) => (
            <li key={s.label} className="flex items-center gap-4 py-3">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  s.done ? "bg-green-500 text-white" : i === nextIndex ? "border-2 border-brand-600 text-brand-700" : "border border-border text-muted-foreground"
                )}
              >
                {s.done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className={cn("flex-1", s.done && "text-muted-foreground line-through")}>{s.label}</span>
              {!s.done && s.href && (
                <Link href={s.href} className={cn("flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700", i !== nextIndex && "text-muted-foreground")}>
                  {i === nextIndex ? "Start" : "Open"} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function Panel({ title, description, action, children, className }) {
  return (
    <Card className={cn("gap-0 p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export default async function DashboardOverview({ searchParams }) {
  const { user, creator } = await requireCreator("/dashboard");
  const sp = await searchParams;
  const range = RANGES.find((r) => r.value === sp?.range) ?? RANGES[1];

  const [stats, offers, publishedOffers, courses, published, payoutAccount] = await Promise.all([
    loadDashboardStats({ creatorId: creator.id, days: range.days }),
    db.offer.count({ where: { creatorId: creator.id } }),
    db.offer.count({ where: { creatorId: creator.id, status: "PUBLISHED" } }),
    db.course.count({ where: { creatorId: creator.id } }),
    db.course.count({ where: { creatorId: creator.id, status: "PUBLISHED" } }),
    db.payoutAccount.findUnique({ where: { creatorId: creator.id }, select: { status: true } }),
  ]);

  const payoutReady = Boolean(payoutAccount);
  const steps = [
    { label: "Create your account", done: true },
    { label: "Set up your creator page", done: true, href: "/dashboard/settings/profile" },
    { label: "Create your first offer", done: offers > 0, href: "/dashboard/offers/new" },
    { label: "Create your first course", done: courses > 0, href: offers > 0 ? "/dashboard/courses?new=1" : "/dashboard/offers/new" },
    { label: "Publish your offer", done: publishedOffers > 0 && published > 0, href: "/dashboard/offers" },
    { label: "Add your payout details to get paid", done: payoutReady, href: "/dashboard/settings/payout" },
  ];
  const setupDone = steps.every((s) => s.done);

  const { totals, series, progress, topOffers, recent } = stats;
  const versus = `vs previous ${range.days === 365 ? "12 months" : `${range.days} days`}`;
  const label = (d) => (d.from === d.to ? day(d.from) : `${day(d.from)} – ${day(d.to)}`);
  const earnedData = series.map((d) => ({ label: day(d.from), range: label(d), value: d.earned }));
  const studentData = series.map((d) => ({ label: day(d.from), range: label(d), value: d.students }));
  const finishedPercent = progress.students ? Math.round((progress.finished / progress.students) * 100) : null;
  const per = range.days > 90 ? "week" : "day";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {!payoutReady && (
        <section aria-labelledby="payout-alert" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 to-brand-700 p-6 text-white sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-highlight/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10">
              <TriangleAlert className="h-7 w-7 text-highlight" aria-hidden />
            </span>
            <div className="flex-1">
              <h2 id="payout-alert" className="text-xl font-semibold">Important</h2>
              <p className="mt-1 text-brand-100">
                We pay your earnings to your bank account or UPI. You can create offers and courses now, and sales build up in your earnings, but you need to add your payout details before you can withdraw them.
              </p>
            </div>
            <Link href="/dashboard/settings/payout" className={cn(buttonVariants({ variant: "secondary" }), "h-11 px-5 text-base")}>
              Add payout details
            </Link>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hello {creator.displayName || user.name}</h1>
          <p className="mt-1 text-muted-foreground">Here is how your teaching business is doing.</p>
        </div>
        <RangeTabs ranges={RANGES} current={range.value} />
      </div>

      {!setupDone && <SetupChecklist steps={steps} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Earnings" value={formatInr(totals.earned)} icon={Wallet} change={percentChange(totals.earned, totals.prevEarned)} now={totals.earned} versus={versus} spark={series.map((d) => d.earned)} />
        <StatCard label="Sales" value={totals.sales.toLocaleString("en-IN")} icon={ShoppingBag} change={percentChange(totals.sales, totals.prevSales)} now={totals.sales} versus={versus} spark={series.map((d) => d.sales)} />
        <StatCard label="New students" value={totals.students.toLocaleString("en-IN")} icon={Users} change={percentChange(totals.students, totals.prevStudents)} now={totals.students} versus={versus} spark={series.map((d) => d.students)} />
        <StatCard
          label="Completion rate"
          value={finishedPercent == null ? "—" : `${finishedPercent}%`}
          icon={GraduationCap}
          hint={progress.students ? `${progress.finished} of ${plural(progress.students, "enrolled student", "enrolled students")} finished a course` : "Shows once students enrol"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Earnings" description={`Your share of sales, per ${per}. Total ${formatInr(totals.earned)} from ${formatInr(totals.gross)} sold.`} className="lg:col-span-2">
          <TrendChart data={earnedData} kind="area" money ariaLabel={`Earnings per ${per}, ${range.label.toLowerCase()}`} empty="No sales in this period yet. Your earnings will show up here." />
          <ChartTable heading="Earnings" valueLabel="Earnings" rows={series.map((d) => ({ key: d.from, label: label(d), value: formatInr(d.earned) }))} />
        </Panel>

        <Panel title="Top offers" description={`By money earned, ${range.label.toLowerCase()}.`}>
          {topOffers.length === 0 ? (
            <p className="rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground">No sales in this period yet.</p>
          ) : (
            <RankBars items={topOffers.map((o) => ({ id: o.id, label: o.title, value: o.gross, display: formatInr(o.gross), sub: plural(o.sales, "sale", "sales") }))} />
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="New students" description={`People who joined one of your courses for the first time, per ${per}.`} className="lg:col-span-3">
          <TrendChart data={studentData} kind="columns" unit={["new student", "new students"]} ariaLabel={`New students per ${per}, ${range.label.toLowerCase()}`} empty="No new students in this period yet." />
          <ChartTable heading="New students" valueLabel="New students" rows={series.map((d) => ({ key: d.from, label: label(d), value: String(d.students) }))} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Recent sales"
          className="lg:col-span-3"
          action={recent.length > 0 ? <Link href="/dashboard/orders" className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">View all orders <ArrowRight className="h-4 w-4" aria-hidden /></Link> : null}
        >
          {recent.length === 0 ? (
            <EmptyState icon={IndianRupee} title="No sales yet" description="When someone buys one of your offers, it will show up here." className="border-0 bg-muted py-10" />
          ) : (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <thead className="border-y border-border bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 font-medium">Buyer</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Offer</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Date</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Amount</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">You earn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td className="max-w-56 px-5 py-3.5">
                        <p className="truncate font-medium" title={o.buyerName}>{o.buyerName}</p>
                        <p className="truncate text-xs text-muted-foreground" title={o.buyerEmail}>{o.buyerEmail}</p>
                      </td>
                      <td className="max-w-56 px-4 py-3.5">
                        <Link href={`/dashboard/offers/${o.offerId}`} className="block truncate hover:text-brand-700 hover:underline" title={o.offer.title}>{o.offer.title}</Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">{formatDateTime(o.createdAt)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums">{formatInr(o.amountInr)}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right tabular-nums text-muted-foreground">{formatInr(o.creatorShareInr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
