import Link from "next/link";
import { ArrowRight, Check, GraduationCap, IndianRupee, ShoppingBag, TriangleAlert, Users, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { MODULES, hasModule } from "@/lib/team";
import { siteUrl } from "@/lib/site-url";
import { StartCards } from "@/components/dashboard/start-cards";
import { RANGES, loadDashboardStats, percentChange } from "@/lib/dashboard-stats";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { TrendChart } from "@/components/dashboard/charts";
import { ChartTable, RangeTabs, RankBars, StatCard } from "@/components/dashboard/widgets";
import { cn } from "@/lib/utils";
import { asksForPayoutDetails } from "@/lib/academy";

export const metadata = { title: "Dashboard" };

// "25 Nov" from "2026-11-25".
const day = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const plural = (n, one, many) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

// The setup list, shown until every step is done. It is one line (progress and the next step) that opens to the full list.
function SetupChecklist({ steps }) {
  const completed = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);
  const next = steps[nextIndex];
  return (
    <Card className="gap-0 p-0 ring-0">
      <details className="group" open={completed < 3}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold">Finish setting up</h2>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">{completed} of {steps.length} done</span>
            </div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed} aria-label="Setup progress" className="mt-2.5 h-1.5 max-w-md rounded-full bg-muted">
              <div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: `${(completed / steps.length) * 100}%` }} />
            </div>
          </div>
          {next?.href && (
            <Link href={next.href} className={cn(buttonVariants({ size: "sm" }), "h-9 px-4")}>
              {next.label} <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
            </Link>
          )}
        </summary>
        <ol className="space-y-1 px-5 pb-4 pt-1">
          {steps.map((s, i) => (
            <li key={s.label} className="flex items-center gap-3.5 rounded-lg px-1 py-2.5">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  s.done ? "bg-green-500 text-white" : i === nextIndex ? "border-2 border-brand-600 text-brand-700" : "border border-border text-muted-foreground"
                )}
              >
                {s.done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className={cn("flex-1 text-sm", s.done && "text-muted-foreground line-through")}>{s.label}</span>
              {!s.done && s.href && (
                <Link href={s.href} className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">
                  {i === nextIndex ? "Start" : "Open"} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}

function Panel({ title, description, action, headline, children, className }) {
  return (
    <Card className={cn("min-w-0 gap-0 p-4 ring-0 sm:p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {headline && <div className="mb-4">{headline}</div>}
      {children}
    </Card>
  );
}

// What a team member without the Earnings part sees instead of the school's figures: a hello and the parts they may use.
function TeamHome({ name, school, modules }) {
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-medium text-muted-foreground">{today}</p>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Hello, {name}</h1>
        <p className="mt-1 text-muted-foreground">You are on the team of {school}. Here is what you can open.</p>
      </div>
      {modules.length === 0 ? (
        <p className="rounded-2xl border border-border bg-background px-6 py-10 text-center text-sm text-muted-foreground">The owner has not given you any part of the dashboard yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {modules.map((m) => (
            <li key={m.key}>
              <Link href={`/dashboard/${m.key}`} className="flex items-center justify-between rounded-2xl border border-border bg-background px-5 py-4 text-base font-semibold transition hover:bg-muted">
                {m.label}
                <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function DashboardOverview({ searchParams }) {
  const { user, creator, member } = await requireCreator("/dashboard");
  // The figures on this page are money and student numbers: only the owner, Admins and members given Earnings see them.
  if (member && !hasModule(member, "earnings")) {
    return <TeamHome name={user.name || user.email} school={creator.displayName} modules={MODULES.filter((m) => hasModule(member, m.key))} />;
  }
  const sp = await searchParams;
  const range = RANGES.find((r) => r.value === sp?.range) ?? RANGES[1];

  const [stats, offers, publishedOffers, courses, published, payoutAccount] = await Promise.all([
    loadDashboardStats({ creatorId: creator.id, days: range.days }),
    db.offer.count({ where: { creatorId: creator.id } }),
    db.offer.count({ where: { creatorId: creator.id, status: "PUBLISHED" } }),
    db.course.count({ where: { creatorId: creator.id } }),
    db.course.count({ where: { creatorId: creator.id, status: "PUBLISHED" } }),
    asksForPayoutDetails(member) ? db.payoutAccount.findUnique({ where: { creatorId: creator.id }, select: { status: true } }) : null,
  ]);

  // Payout details are the owner's job on the marketplace: a team member, or an academy (paid straight into its
  // own gateway), is never asked for them.
  const payoutReady = Boolean(payoutAccount) || !asksForPayoutDetails(member);
  const steps = [
    { label: "Create your account", done: true },
    { label: "Set up your creator page", done: true, href: "/dashboard/settings/profile" },
    { label: "Create your first offer", done: offers > 0, href: "/dashboard/offers/new" },
    { label: "Create your first course", done: courses > 0, href: offers > 0 ? "/dashboard/courses?new=1" : "/dashboard/offers/new" },
    { label: "Publish your offer", done: publishedOffers > 0 && published > 0, href: "/dashboard/offers" },
    ...(!asksForPayoutDetails(member) ? [] : [{ label: "Add your payout details to get paid", done: payoutReady, href: "/dashboard/settings/payout" }]),
  ];
  const setupDone = steps.every((s) => s.done);

  const { totals, series, progress, topOffers, recent } = stats;
  const versus = `vs previous ${range.days === 365 ? "12 months" : `${range.days} days`}`;
  const label = (d) => (d.from === d.to ? day(d.from) : `${day(d.from)} – ${day(d.to)}`);
  const earnedData = series.map((d) => ({ label: day(d.from), range: label(d), value: d.earned }));
  const studentData = series.map((d) => ({ label: day(d.from), range: label(d), value: d.students }));
  const finishedPercent = progress.students ? Math.round((progress.finished / progress.students) * 100) : null;
  const per = range.days > 90 ? "week" : "day";
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {!payoutReady && (
        <section aria-labelledby="payout-alert" className="flex flex-col gap-3 rounded-xl bg-amber-50 px-5 py-4 sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <TriangleAlert className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="payout-alert" className="text-sm font-semibold text-amber-900">Add your payout details to get paid</h2>
            <p className="mt-0.5 text-sm text-amber-800">Sales build up in your earnings now, but you need payout details before you can withdraw them.</p>
          </div>
          <Link href="/dashboard/settings/payout" className={cn(buttonVariants({ size: "sm" }), "h-9 px-4")}>
            Add payout details
          </Link>
        </section>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{today}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Hello, {member ? user.name || user.email : creator.displayName || user.name}</h1>
          <p className="mt-1 text-muted-foreground">Here is how your teaching business is doing.</p>
        </div>
        <RangeTabs ranges={RANGES} current={range.value} />
      </div>

      {!setupDone && <SetupChecklist steps={steps} />}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="orange" label="Earnings" value={formatInr(totals.earned)} icon={Wallet} change={percentChange(totals.earned, totals.prevEarned)} now={totals.earned} versus={versus} spark={series.map((d) => d.earned)} />
        <StatCard tone="blue" label="Sales" value={totals.sales.toLocaleString("en-IN")} icon={ShoppingBag} change={percentChange(totals.sales, totals.prevSales)} now={totals.sales} versus={versus} spark={series.map((d) => d.sales)} />
        <StatCard tone="green" label="New students" value={totals.students.toLocaleString("en-IN")} icon={Users} change={percentChange(totals.students, totals.prevStudents)} now={totals.students} versus={versus} spark={series.map((d) => d.students)} />
        <StatCard
          tone="violet"
          label="Completion rate"
          value={finishedPercent == null ? "—" : `${finishedPercent}%`}
          icon={GraduationCap}
          hint={progress.students ? `${progress.finished} of ${plural(progress.students, "enrolled student", "enrolled students")} finished a course` : "Shows once students enrol"}
        />
      </div>

      <StartCards link={`${siteUrl()}/c/${creator.slug}`} show={{ offers: hasModule(member, "offers"), storefront: hasModule(member, "storefront"), courses: hasModule(member, "courses"), community: hasModule(member, "community") }} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          title="Earnings"
          description={`Your share of sales, per ${per}.`}
          className="lg:col-span-2"
          headline={
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-semibold tracking-tight">{formatInr(totals.earned)}</span>
              <span className="text-sm text-muted-foreground">from {formatInr(totals.gross)} sold</span>
            </p>
          }
        >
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          title="New students"
          description={`People who joined one of your courses for the first time, per ${per}.`}
          className="lg:col-span-3"
          headline={<p className="text-3xl font-semibold tracking-tight">{totals.students.toLocaleString("en-IN")}</p>}
        >
          <TrendChart data={studentData} kind="columns" unit={["new student", "new students"]} ariaLabel={`New students per ${per}, ${range.label.toLowerCase()}`} empty="No new students in this period yet." />
          <ChartTable heading="New students" valueLabel="New students" rows={series.map((d) => ({ key: d.from, label: label(d), value: String(d.students) }))} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          title="Recent sales"
          className="lg:col-span-3"
          action={recent.length > 0 ? <Link href="/dashboard/orders" className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700">View all orders <ArrowRight className="h-4 w-4" aria-hidden /></Link> : null}
        >
          {recent.length === 0 ? (
            <EmptyState icon={IndianRupee} title="No sales yet" description="When someone buys one of your offers, it will show up here." className="border-0 bg-muted py-10" />
          ) : (
            <div className="-mx-4 sm:-mx-5 md:overflow-x-auto md:px-3">
              <table className="block w-full text-sm md:table md:min-w-[40rem] md:border-separate md:border-spacing-y-1">
                <thead className="hidden text-left md:table-header-group text-xs font-medium text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Buyer</th>
                    <th scope="col" className="px-3 py-2 font-medium">Offer</th>
                    <th scope="col" className="px-3 py-2 font-medium">Date</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">You earn</th>
                  </tr>
                </thead>
                <tbody className="block divide-y divide-border md:table-row-group md:divide-y-0">
                  {recent.map((o) => (
                    <tr key={o.id} className="group flex items-center gap-3 px-4 py-2.5 md:table-row md:p-0">
                      <td className="min-w-0 flex-1 md:max-w-64 md:rounded-l-xl md:px-3 md:py-3 transition group-hover:bg-muted">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">{(o.buyerName || o.buyerEmail || "?").trim().charAt(0).toUpperCase()}</span>
                          <div className="min-w-0">
                            <p className="truncate font-medium" title={o.buyerName}>{o.buyerName}</p>
                            <p className="hidden truncate text-xs text-muted-foreground md:block" title={o.buyerEmail}>{o.buyerEmail}</p>
                            <p className="truncate text-xs text-muted-foreground md:hidden">{formatDateTime(o.createdAt)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell md:max-w-56 md:px-3 md:py-3 transition group-hover:bg-muted">
                        <Link href={`/dashboard/offers/${o.offerId}`} className="inline-block max-w-full truncate rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground hover:bg-brand-50 hover:text-brand-700 group-hover:bg-background" title={o.offer.title}>{o.offer.title}</Link>
                      </td>
                      <td className="hidden whitespace-nowrap md:table-cell md:px-3 md:py-3 text-muted-foreground transition group-hover:bg-muted">{formatDateTime(o.createdAt)}</td>
                      <td className="hidden whitespace-nowrap md:table-cell md:px-3 md:py-3 text-right font-semibold tabular-nums transition group-hover:bg-muted">{formatInr(o.amountInr)}</td>
                      <td className="shrink-0 whitespace-nowrap md:rounded-r-xl md:px-3 md:py-3 md:text-sm text-right font-semibold tabular-nums text-green-700 transition group-hover:bg-muted">+{formatInr(o.creatorShareInr)}</td>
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
