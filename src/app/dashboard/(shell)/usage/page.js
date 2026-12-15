import { BarChart3 } from "lucide-react";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { site, isAcademy } from "@/lib/site";
import { bunnyUsage } from "@/lib/bunny-usage";
import { computeBill } from "@/lib/usage-pricing";
import { formatInr } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";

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

const rate = (inr) => `${formatInr(Math.round(inr * 100))}`;

function Section({ title }) {
  return (
    <tr className="bg-muted/50">
      <th scope="colgroup" colSpan={2} className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </th>
    </tr>
  );
}

function Line({ label, note, amount, strong, sub }) {
  return (
    <tr className={strong ? "border-t border-border text-base font-semibold" : sub ? "font-medium" : ""}>
      <td className="px-4 py-3">
        {label}
        {note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}
      </td>
      <td className="px-4 py-3 text-right tabular-nums">{formatInr(amount)}</td>
    </tr>
  );
}

export default async function UsagePage() {
  const { creator } = await requireOwner("/dashboard/usage");
  const pricing = site.usage;

  // An academy owns its whole library. On the marketplace the library is shared, so a creator sees only the
  // videos they uploaded.
  let videoIds = null;
  if (!isAcademy()) {
    const lessons = await db.lesson.findMany({
      where: { videoProvider: "BUNNY_STREAM", videoRef: { not: null }, module: { course: { creatorId: creator.id } } },
      select: { videoRef: true },
    });
    videoIds = lessons.map((l) => l.videoRef);
  }
  const usage = videoIds && videoIds.length === 0 ? { ok: true, storageBytes: 0, videoCount: 0, watchSeconds: 0, bandwidthGb: 0, month: new Date() } : await bunnyUsage({ videoIds, streamMbps: pricing.streamMbps });

  if (!usage.ok) {
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <h1 className="text-2xl font-semibold tracking-tight">Usage &amp; billing</h1>
        <EmptyState
          icon={BarChart3}
          title={usage.reason === "not-configured" ? "Video is not set up" : "Usage is not available right now"}
          description={usage.reason === "not-configured" ? "Video storage has not been connected for this school yet." : "We could not read your video usage. Try again in a few minutes."}
        />
      </div>
    );
  }

  const bill = computeBill(usage, pricing);
  const month = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(usage.month);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usage &amp; billing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          What your videos use on {site.name} and what it comes to, {month} so far (up to {formatDate(new Date())}).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Videos" value={usage.videoCount} />
        <Stat label="Storage used" value={gb(bill.storageGb)} hint="All your uploaded videos" />
        <Stat label="Watched this month" value={hours(usage.watchSeconds)} hint="By your students" />
        <Stat label="Data streamed" value={gb(bill.bandwidthGb)} hint="Estimated from watch time" />
      </div>

      <section aria-label="Bill so far" className="overflow-hidden rounded-2xl border border-border bg-background">
        <h2 className="px-4 pt-4 text-lg font-semibold">Estimated bill</h2>
        <table className="mt-2 w-full text-sm">
          <tbody className="divide-y divide-border">
            <Section title="Video hosting cost (what our video provider, Bunny, charges for your usage)" />
            <Line label="Video storage" note={`${gb(bill.storageGb)} × ${rate(pricing.storageUsdPerGb * pricing.usdToInr)} per GB`} amount={bill.storage} />
            <Line label="Video streaming" note={`${gb(bill.bandwidthGb)} × ${rate(pricing.bandwidthUsdPerGb * pricing.usdToInr)} per GB`} amount={bill.bandwidth} />
            <Line label="Hosting cost" amount={bill.bunny} sub />
            <Section title={`Our fee`} />
            {pricing.markupPercent > 0 && <Line label="Service charge" note={`${pricing.markupPercent}% of the hosting cost`} amount={bill.markup} />}
            <Line label="Platform fee" note="Fixed, per month" amount={bill.platformFee} />
            <Line label="Total this month" amount={bill.total} strong />
          </tbody>
        </table>
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
          Rates are what our video provider charges per GB (converted at ₹{pricing.usdToInr} to the dollar). This is an estimate that grows as your students watch; streaming is worked out from the time watched, so the final invoice can differ a little.
        </p>
      </section>
    </div>
  );
}
