"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "@/components/toast";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard/affiliates", label: "Affiliate Sales" },
  { href: "/dashboard/affiliates/payouts", label: "Payouts" },
  { href: "/dashboard/affiliates/people", label: "All Affiliates" },
  { href: "/dashboard/affiliates/settings", label: "Settings" },
];

export function AffiliateTabs() {
  const pathname = usePathname();
  // The grey line is drawn inside the bar, so a tab underline never pokes below it and no up-and-down
  // scrollbar appears. It still scrolls sideways on a narrow screen.
  return (
    <nav aria-label="Affiliates" className="flex gap-6 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)]">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={pathname === t.href ? "page" : undefined}
          className={cn("shrink-0 border-b-2 py-3 text-[15px] font-semibold", pathname === t.href ? "border-brand-600 text-brand-700" : "border-transparent text-muted-foreground hover:text-foreground")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

// The table and button styles of the Offers and Coupons pages.
export const th = "relative px-4 py-4 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";
export const square =
  "flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";
export const big = "h-11 px-5 text-sm font-semibold";

const STATUS = {
  "On hold": "bg-slate-200 text-slate-700",
  Ready: "bg-sky-100 text-sky-800",
  Paid: "bg-green-600 text-white",
  Cancelled: "bg-red-100 text-red-700",
};

export function SaleStatus({ status }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", STATUS[status])}>{status}</span>;
}

export async function copyText(value, done = "Copied") {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(done);
  } catch {
    toast.error("Could not copy.");
  }
}

export function download(name, csv) {
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
