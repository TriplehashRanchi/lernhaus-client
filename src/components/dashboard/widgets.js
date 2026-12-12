import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// The pieces the dashboard is made of that need no interaction. The trend charts are in charts.js.

// ---------------------------------------------------------------- the period picker

// One row above everything it controls: Last 7 days / 30 / 90 / 12 months.
export function RangeTabs({ ranges, current, base = "/dashboard" }) {
  return (
    <nav aria-label="Period" className="grid w-full grid-cols-4 rounded-xl bg-card p-1 sm:inline-flex sm:w-auto">
      {ranges.map((r) => (
        <Link
          key={r.value}
          href={r.value === current ? base : `${base}?range=${r.value}`}
          aria-current={r.value === current ? "page" : undefined}
          scroll={false}
          className={cn(
            "whitespace-nowrap rounded-lg px-1 py-2 text-center text-[13px] font-medium transition sm:px-3 sm:py-1.5 sm:text-sm",
            r.value === current ? "bg-primary text-white shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <span className="sm:hidden">{r.label.replace("Last ", "")}</span>
          <span className="hidden sm:inline">{r.label}</span>
        </Link>
      ))}
    </nav>
  );
}

// ---------------------------------------------------------------- headline numbers

// The colour of each headline card: the badge behind its icon and the line of its trend.
const TONES = {
  orange: { badge: "bg-brand-50 text-brand-600", line: "var(--brand-600)" },
  blue: { badge: "bg-blue-50 text-blue-600", line: "#2563eb" },
  green: { badge: "bg-emerald-50 text-emerald-600", line: "#059669" },
  violet: { badge: "bg-violet-50 text-violet-600", line: "#7c3aed" },
};

// A tiny line of the last days, no axes: it only shows the shape.
function Sparkline({ values, color }) {
  const n = values.length;
  const max = Math.max(...values, 0);
  if (n < 2) return null;
  const y = (v) => (max === 0 ? 28 : 28 - (v / max) * 24);
  const pts = values.map((v, i) => [(i / (n - 1)) * 120, y(v)]);
  const line = pts.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden className="h-9 w-full overflow-visible">
      {max > 0 && <path d={`${line} L120 32 L0 32 Z`} fill={color} fillOpacity="0.1" />}
      <path d={line} fill="none" stroke={max > 0 ? color : "var(--border)"} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// "+12%" in green with an up arrow, "-4%" in red with a down arrow, "New" when there was nothing before.
function Delta({ change, now, versus }) {
  if (change == null) {
    return now > 0 ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
        <ArrowUpRight className="h-3 w-3" aria-hidden /> New
      </span>
    ) : (
      <span className="text-xs text-muted-foreground">No change</span>
    );
  }
  const up = change >= 0;
  const shown = Math.abs(change) >= 100 ? Math.round(Math.abs(change)) : Math.round(Math.abs(change) * 10) / 10;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold", up ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700")}>
        {up ? <ArrowUpRight className="h-3 w-3" aria-hidden /> : <ArrowDownRight className="h-3 w-3" aria-hidden />}
        {up ? "+" : "−"}
        {shown}%
      </span>
      <span className="text-xs text-muted-foreground">{versus}</span>
    </span>
  );
}

// label · big number · change against the period before · a small trend line.
export function StatCard({ label, value, icon: Icon, change, now = 0, versus, hint, spark, tone = "orange" }) {
  const t = TONES[tone] ?? TONES.orange;
  return (
    <Card className="min-w-0 gap-0 p-3.5 ring-0 sm:p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <span className={`flex h-8 w-8 shrink-0 items-center sm:h-9 sm:w-9 justify-center rounded-full ${t.badge}`}>
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 break-words text-xl font-semibold tracking-tight sm:mt-3 sm:text-3xl">{value}</p>
      <div className="mt-1.5 min-h-6">{versus ? <Delta change={change} now={now} versus={versus} /> : <span className="text-xs text-muted-foreground">{hint}</span>}</div>
      {spark && <div className="mt-auto pt-3">
        <Sparkline values={spark} color={t.line} />
      </div>}
    </Card>
  );
}

// ---------------------------------------------------------------- bars

// One row per item: its name, a thin bar as long as its value compared with the biggest, and the figures
// at the end of the bar. `items`: [{ id, label, value, display, sub }]
export function RankBars({ items }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-4">
      {items.map((i) => (
        <li key={i.id}>
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-medium" title={i.label}>
              {i.label}
            </p>
            <p className="shrink-0 text-sm font-semibold">{i.display}</p>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-brand-50">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, (i.value / max) * 100)}%` }} />
          </div>
          {i.sub && <p className="mt-1 text-xs text-muted-foreground">{i.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

// A thin meter: how much of a whole is filled.
export function Meter({ percent, label }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-brand-50" role="img" aria-label={label}>
      <div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------- the same numbers as a table

// "View as table" under a chart: every value, for anyone who cannot or would rather not read the picture.
export function ChartTable({ heading, rows, valueLabel }) {
  return (
    <details className="group mt-3 pt-1">
      <summary className="cursor-pointer list-none text-sm font-medium text-brand-600 hover:text-brand-700 [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">View as table</span>
        <span className="hidden group-open:inline">Hide table</span>
      </summary>
      <div className="mt-3 max-h-64 overflow-auto rounded-lg bg-muted/40">
        <table className="w-full text-sm">
          <caption className="sr-only">{heading}</caption>
          <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Date
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                {valueLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="px-3 py-1.5 text-muted-foreground">{r.label}</td>
                <td className="px-3 py-1.5 text-right font-medium tabular-nums">{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
