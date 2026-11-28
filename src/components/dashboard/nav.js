"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, BookOpen, ChevronDown, Handshake, MessagesSquare, Receipt, Rocket, Settings, Tag, TicketPercent, Trophy, Users, Wallet, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Get started", icon: Rocket, exact: true },
  { href: "/dashboard/offers", label: "Offers", icon: Tag },
  { href: "/dashboard/courses", label: "Courses", icon: BookOpen },
  { href: "/dashboard/coupons", label: "Coupons", icon: TicketPercent },
  { href: "/dashboard/certificates", label: "Certificates", icon: Award },
  { href: "/dashboard/community", label: "Community", icon: MessagesSquare },
  { href: "/dashboard/automations", label: "Automations", icon: Zap },
  {
    label: "Gamification",
    icon: Trophy,
    children: [
      { href: "/dashboard/gamification", label: "Points", exact: true },
      { href: "/dashboard/gamification/badges", label: "Badges" },
      { href: "/dashboard/gamification/leaderboard", label: "Leaderboard" },
      { href: "/dashboard/gamification/settings", label: "Settings" },
    ],
  },
  {
    label: "Partnerships",
    icon: Handshake,
    children: [{ href: "/dashboard/affiliates", label: "Affiliates" }],
  },
  { href: "/dashboard/students", label: "Students", icon: Users },
  { href: "/dashboard/orders", label: "Orders", icon: Receipt },
  { href: "/dashboard/earnings", label: "Earnings", icon: Wallet },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const row = "flex shrink-0 items-center gap-4 rounded-xl px-4 py-3 text-base font-medium transition md:text-[17px]";
const idle = "text-slate-600 hover:bg-muted hover:text-slate-900";
const current = "bg-brand-50 font-semibold text-slate-900";

// A menu item with pages under it. It is open while one of those pages is shown, and can be opened or
// closed by clicking it.
function Group({ item, pathname }) {
  const matches = (c) => (c.exact ? pathname === c.href : pathname.startsWith(c.href));
  const inside = item.children.some(matches);
  // null = the creator has not chosen, so it follows the page.
  const [chosen, setChosen] = useState(null);
  const open = chosen ?? inside;
  const Icon = item.icon;
  return (
    <div className="flex shrink-0 gap-1 md:flex-col">
      <button type="button" onClick={() => setChosen(!open)} aria-expanded={open} className={cn(row, "w-full text-left", inside && !open ? current : idle, inside && "font-semibold text-slate-900")}>
        <Icon className={cn("h-6 w-6 shrink-0", inside ? "text-brand-600" : "text-slate-700")} aria-hidden />
        <span className="flex-1">{item.label}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul className="flex gap-1 md:flex-col">
          {item.children.map((c) => {
            const active = matches(c);
            return (
              <li key={c.href} className="shrink-0">
                <Link
                  href={c.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex items-center gap-3 rounded-xl px-4 py-2.5 text-[15px] font-medium transition md:pl-[3.25rem]", active ? current : idle)}
                >
                  <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-brand-600" : "bg-slate-400")} />
                  {c.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((item) => {
        if (item.children) return <Group key={item.label} item={item} pathname={pathname} />;
        const { href, label, icon: Icon, exact } = item;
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
