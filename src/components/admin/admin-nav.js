"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
// Filled icons, the same set as the creator dashboard's menu.
import { ChartLineUp, Receipt, SealCheck, SquaresFour, Wallet } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

// The left menu, styled like the creator dashboard's. A number shows how much is waiting.
export function AdminNav({ waiting = {} }) {
  const pathname = usePathname();
  const items = [
    { href: "/admin", label: "Overview", icon: SquaresFour, exact: true },
    { href: "/admin/payouts", label: "Payouts", icon: Wallet, count: waiting.payouts },
    { href: "/admin/creators", label: "Payout details", icon: SealCheck, count: waiting.details },
    { href: "/admin/orders", label: "Orders", icon: Receipt },
    { href: "/admin/usage", label: "Usage", icon: ChartLineUp },
  ];
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label, icon: Icon, exact, count }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-4 rounded-xl px-2.5 py-2.5 text-base font-medium transition",
              active ? "bg-brand-50 font-semibold text-slate-900" : "text-[#656565] hover:bg-muted hover:text-slate-900"
            )}
          >
            <Icon weight="fill" className={cn("h-6 w-6 shrink-0", active ? "text-brand-600" : "text-[#656565]")} aria-hidden />
            <span className="flex-1">{label}</span>
            {count > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white" aria-label={`${count} waiting`}>
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
