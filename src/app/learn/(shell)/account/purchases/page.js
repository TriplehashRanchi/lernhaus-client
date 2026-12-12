import { Suspense } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, PlayCircle, Receipt } from "lucide-react";
import { requireLearner } from "@/lib/auth";
import { listPurchases } from "@/lib/purchases";
import { EmptyState } from "@/components/empty-state";
import { SettingsHeader } from "@/components/settings/settings-shell";
import { cn } from "@/lib/utils";
import Loading from "./loading";

export const metadata = { title: "Purchase history" };

// Paise to "₹1,499" (or "₹1,499.50").
const rupees = (paise) => {
  const r = (paise ?? 0) / 100;
  return `₹${r.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
const day = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const moment = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const STATUS = {
  PAID: { label: "Paid", cls: "bg-green-50 text-green-700" },
  FREE: { label: "Free", cls: "bg-blue-50 text-blue-700" },
  REFUNDED: { label: "Refunded", cls: "bg-amber-50 text-amber-700" },
};

function Row({ label, value, mono }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right font-medium break-all", mono && "font-mono text-xs text-slate-600")}>{value}</dd>
    </div>
  );
}

// One purchase: a summary line that opens to its courses, coupon, payment and order IDs.
function Purchase({ p }) {
  const status = p.status === "PAID" && p.amountInr === 0 ? STATUS.FREE : STATUS[p.status] ?? STATUS.PAID;
  return (
    <details className="group overflow-hidden rounded-2xl border border-border bg-background">
      <summary className="flex cursor-pointer list-none items-center gap-4 p-4 transition hover:bg-slate-50 sm:p-5 [&::-webkit-details-marker]:hidden">
        {p.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.coverUrl} alt="" className="h-16 w-24 shrink-0 rounded-lg bg-slate-100 object-cover" />
        ) : (
          <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <BookOpen className="h-6 w-6" aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-base font-semibold">{p.title}</span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground">
            {p.coach} · {day(p.date)}
          </span>
          <span className="mt-1.5 flex items-center gap-2">
            <span className={cn("font-bold", p.status === "REFUNDED" && "text-slate-400 line-through")}>{p.amountInr ? rupees(p.amountInr) : "Free"}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", status.cls)}>{status.label}</span>
          </span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>

      <div className="space-y-4 border-t border-border px-4 sm:px-5 py-4">
        {p.courses.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{p.courses.length === 1 ? "Course" : `${p.courses.length} courses`}</p>
            <ul className="space-y-1.5">
              {p.courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/learn/${c.id}`} className="flex items-center gap-2 text-[15px] hover:text-brand-700">
                    <PlayCircle className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <dl className="space-y-2">
          {p.discountInr > 0 && (
            <>
              <Row label="Price" value={rupees(p.amountInr + p.discountInr)} />
              <Row label={p.couponCode ? `Coupon ${p.couponCode}` : "Discount"} value={`− ${rupees(p.discountInr)}`} />
            </>
          )}
          <Row label={p.status === "REFUNDED" ? "Paid, then refunded" : "Amount paid"} value={p.amountInr ? rupees(p.amountInr) : "Free"} />
          <Row label="Date" value={moment(p.date)} />
          {p.paymentId && <Row label="Payment ID" value={p.paymentId} mono />}
          <Row label="Order ID" value={p.id} mono />
        </dl>
      </div>
    </details>
  );
}

async function Purchases() {
  const user = await requireLearner("/learn/account/purchases");
  const purchases = await listPurchases(user.id);
  if (!purchases.length) return <EmptyState icon={Receipt} title="No purchases yet" description="Courses you buy will show up here." />;
  return (
    <div className="space-y-3">
      {purchases.map((p) => (
        <Purchase key={p.id} p={p} />
      ))}
    </div>
  );
}

export default function PurchasesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Purchase history" description="Everything you bought, newest first. Open one for its details." backHref="/learn/account" backLabel="My account" />
      <Suspense fallback={<Loading bare />}>
        <Purchases />
      </Suspense>
    </div>
  );
}
