"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "@/components/toast";
import { Download, Search } from "lucide-react";
import { exportSales } from "@/app/dashboard/affiliates/actions";
import { SalesDialog } from "@/components/affiliates/sales-dialog";
import { big, download, th } from "@/components/affiliates/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SoftForm } from "@/components/soft-form";

const dateBox = "h-12 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50";

export function AffiliateSales({ rows, totals, from, to }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null); // the affiliate whose sales are in the window
  const [exporting, startExport] = useTransition();
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => [r.name, r.email, r.phone].some((v) => v.toLowerCase().includes(q))) : rows;

  function exportCsv() {
    startExport(async () => {
      try {
        const res = await exportSales({ from, to });
        if (res?.ok) download("affiliate-sales.csv", res.csv);
        else toast.error("Could not export.");
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const cards = [
    { label: "Sales by Affiliates", value: totals.sales.toLocaleString("en-IN") },
    { label: "Sales Amount", value: formatInr(totals.amountInr) },
    { label: "Affiliates Commission", value: formatInr(totals.commissionInr) },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone or email"
            aria-label="Search affiliates"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
        </div>
        {/* A plain form: choosing dates reloads the page with them in the address. */}
        <SoftForm key={`${from}|${to}`} action="/dashboard/affiliates" className="flex flex-wrap items-center gap-2">
          <input type="date" name="from" defaultValue={from} aria-label="Start date" className={dateBox} />
          <span className="text-muted-foreground">to</span>
          <input type="date" name="to" defaultValue={to} aria-label="End date" className={dateBox} />
          <Button type="submit" variant="outline" className="h-12 px-4">
            Apply
          </Button>
          {(from || to) && (
            <Link href="/dashboard/affiliates" className={cn(buttonVariants({ variant: "ghost" }), "h-12 px-3")}>
              Clear
            </Link>
          )}
        </SoftForm>
        <Button type="button" variant="outline" onClick={exportCsv} disabled={exporting || rows.length === 0} className="h-12 px-4">
          <Download aria-hidden /> Export CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-border bg-background p-5">
            <p className="text-sm font-medium text-muted-foreground">{c.label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight">{c.value}</p>
          </div>
        ))}
      </div>

      <section aria-label="Affiliate sales" className="overflow-hidden rounded-2xl border border-border bg-background">
        {shown.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-muted-foreground">{rows.length === 0 ? "You have no affiliates yet." : "No affiliate matches your search."}</p>
            {rows.length === 0 && (
              <Link href="/dashboard/affiliates/people" className={cn(buttonVariants({ size: "lg" }), big, "mt-4")}>
                Invite an affiliate
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-4 font-semibold">Name</th>
                  <th scope="col" className={th}>Contact</th>
                  <th scope="col" className={th}>Link clicks</th>
                  <th scope="col" className={th}>No. of Sales</th>
                  <th scope="col" className={th}>Sales Amount</th>
                  <th scope="col" className={th}>Commission Earned</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                      <td className="px-6 py-4">
                        <p className="font-semibold">{r.name}</p>
                        {r.status === "PAUSED" && <p className="text-xs font-semibold text-amber-700">Paused</p>}
                      </td>
                      <td data-label="Contact" className="px-4 py-4">
                        <p className="break-all">{r.email}</p>
                        {r.phone && <p className="text-muted-foreground">{r.phone}</p>}
                      </td>
                      <td data-label="Link clicks" className="px-4 py-4">{r.clicks.toLocaleString("en-IN")}</td>
                      <td data-label="Sales" className="px-4 py-4">
                        {r.sales.length > 0 ? (
                          <button type="button" onClick={() => setOpen(r.id)} aria-haspopup="dialog" aria-label={`See the ${r.sales.length} sales by ${r.name}`} className="font-semibold text-brand-600 underline">
                            {r.sales.length}
                          </button>
                        ) : (
                          0
                        )}
                      </td>
                      <td data-label="Amount" className="whitespace-nowrap px-4 py-4">{formatInr(r.amountInr)}</td>
                      <td data-label="Commission" className="whitespace-nowrap px-4 py-4 font-semibold">{formatInr(r.commissionInr)}</td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SalesDialog row={rows.find((r) => r.id === open)} onClose={() => setOpen(null)} />
    </div>
  );
}
