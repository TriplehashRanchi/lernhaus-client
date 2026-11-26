"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, BookOpen, MessagesSquare, Receipt, Rocket, Settings, Tag, TicketPercent, Users, Wallet, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Get started", icon: Rocket, exact: true },
  { href: "/dashboard/offers", label: "Offers", icon: Tag },
  { href: "/dashboard/courses", label: "Courses", icon: BookOpen },
  { href: "/dashboard/coupons", label: "Coupons", icon: TicketPercent },
  { href: "/dashboard/certificates", label: "Certificates", icon: Award },
  { href: "/dashboard/community", label: "Community", icon: MessagesSquare },
  { href: "/dashboard/automations", label: "Automations", icon: Zap },
  { href: "/dashboard/students", label: "Students", icon: Users },
  { href: "/dashboard/orders", label: "Orders", icon: Receipt },
  { href: "/dashboard/earnings", label: "Earnings", icon: Wallet },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-4 rounded-xl px-4 py-3 text-base font-medium transition md:text-[17px]",
              active
                ? "bg-brand-50 font-semibold text-slate-900"
                : "text-slate-600 hover:bg-muted hover:text-slate-900"
            )}
          >
            <Icon className={cn("h-6 w-6 shrink-0", active ? "text-brand-600" : "text-slate-700")} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
