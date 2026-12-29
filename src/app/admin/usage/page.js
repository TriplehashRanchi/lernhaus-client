import { BarChart3 } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { isAcademy, site } from "@/lib/site";
import { creatorUsage } from "@/lib/creator-usage";
import { billAgainstCredit } from "@/lib/usage-credit";
import { usagePricing } from "@/lib/usage-rates";
import { formatInr } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata = { title: "Usage · Admin" };

const MAX_CREATORS = 50;
const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";
const hours = (seconds) => (seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${(seconds / 3600).toFixed(1)} h`);

function Figure({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-border bg-background p-4 sm:p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight">{value}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{hint}</dd>
    </div>
  );
}

// Internal: what each school's bill is made of this month, with our own fee split out. Creators see only the
// all-inclusive amounts on /dashboard/usage. This page only reads: it never changes anyone's credit.
export default async function AdminUsage() {
  await requireAdmin("/admin/usage");
  const pricing = usagePricing();
  const slabs = pricing.marginSlabs
    .map(({ upToInr, percent }) => (Number.isFinite(upToInr) ? `${percent}% up to ${formatInr(upToInr * 100)}` : `${percent}% above that`))
    .join(", ");
  const hasFee = pricing.platformFeeInr > 0;
  const now = new Date();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const creators = await db.creator.findMany({
    where: isAcademy()
      ? { slug: site.school.slug, isDemo: false }
      : {
          isDemo: false,
          OR: [
            { usageMonths: { some: { month } } },
            { emailUsage: { some: { month } } },
            { courses: { some: { modules: { some: { lessons: { some: { videoProvider: "BUNNY_STREAM", videoRef: { not: null } } } } } } } },
          ],
        },
    orderBy: { createdAt: "asc" },
    take: MAX_CREATORS,
    select: { id: true, displayName: true, slug: true, usageMonths: { where: { month } } },
  });

  // One school after another, so a long list does not flood Bunny with requests.
  const rows = [];
  for (const creator of creators) {
    const usage = await creatorUsage(creator, pricing);
    rows.push({ creator, usage, bill: usage.ok ? (await billAgainstCredit(creator.id, usage, pricing)).bill : null, counted: creator.usageMonths[0] ?? null });
  }
  const sum = (key) => rows.reduce((total, r) => total + (r.bill?.[key] ?? 0), 0);
  const unread = rows.filter((r) => !r.bill).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usage</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(month)} so far, estimated. Only you see this split: creators see one all-inclusive amount.
        </p>
      </div>

      <dl className="grid gap-4 sm:grid-cols-3">
        <Figure label="Our earning" value={formatInr(sum("ourFee"))} hint={hasFee ? `Platform fee ${formatInr(sum("platformFee"))} + margin ${formatInr(sum("markup") + sum("emailMarkup"))}` : "Our margin on top of the cost"} />
        <Figure label="Our cost" value={formatInr(sum("bunny") + sum("email"))} hint={`Bunny ${formatInr(sum("bunny"))} + email at Plunk's public price ${formatInr(sum("email"))}`} />
        <Figure label="Creators' total" value={formatInr(sum("total"))} hint="Our cost + our earning" />
      </dl>

      {unread > 0 && <p className="text-sm text-amber-800">Bunny could not be read for {unread} {unread === 1 ? "school" : "schools"}, so the totals leave {unread === 1 ? "it" : "them"} out.</p>}
      {creators.length === MAX_CREATORS && <p className="text-sm text-amber-800">Showing the first {MAX_CREATORS} schools only; the totals cover just these.</p>}

      <section aria-label="Usage by school" className="overflow-hidden rounded-2xl border border-border bg-background">
        {rows.length === 0 ? (
          <p className="flex flex-col items-center gap-2 px-6 py-14 text-center text-sm text-muted-foreground">
            <BarChart3 className="h-6 w-6 text-slate-400" aria-hidden />
            No school uses video or email yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">School</th>
                  {["Watched", "Bunny cost", "Emails", "Plunk price", ...(hasFee ? ["Margin", "Platform fee"] : []), "Our earning", "Creator's total"].map((h) => (
                    <th key={h} scope="col" className={divider}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ creator, usage, bill, counted }) => (
                  <tr key={creator.id} className="border-b border-border align-top last:border-0">
                    <td className="max-w-xs px-6 py-5">
                      <p className="break-words text-base font-semibold">{creator.displayName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {counted ? `${formatInr(counted.totalInr)} taken from wallet, ${formatDateTime(counted.updatedAt)}` : "Not taken from wallet yet this month"}
                      </p>
                    </td>
                    {bill ? (
                      [hours(usage.watchSeconds), formatInr(bill.bunny), usage.emails.toLocaleString("en-IN"), formatInr(bill.email), ...(hasFee ? [formatInr(bill.markup + bill.emailMarkup), formatInr(bill.platformFee)] : []), formatInr(bill.ourFee), formatInr(bill.total)].map((value, i, all) => (
                        <td key={i} className={cn("px-4 py-5 tabular-nums", i === all.length - 2 && "font-semibold")}>{value}</td>
                      ))
                    ) : (
                      <td colSpan={hasFee ? 8 : 6} className="px-4 py-5 text-muted-foreground">
                        {usage.reason === "not-configured" ? "Video is not set up on this deployment." : "Could not read Bunny right now. Try again in a few minutes."}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-muted-foreground">
        Margin on each school&apos;s Bunny cost, and separately on its email, for the month: {slabs}. Email is priced at Plunk&apos;s public rate; our own Plunk sends through AWS SES, which costs less, so we really earn more on it than shown.{" "}
        {hasFee && <>After {pricing.platformFeeAfterMinutes} minutes watched in a month the platform fee builds up at {formatInr(pricing.platformFeePerMinuteInr * 100)} a minute, up to {formatInr(pricing.platformFeeInr * 100)}. It is only taken from money in the wallet, never from an empty one. </>}
        A school&apos;s wallet is updated only when its owner opens their Usage &amp; billing page.
      </p>
    </div>
  );
}
