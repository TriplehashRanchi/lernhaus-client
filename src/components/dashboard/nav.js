"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
// Filled icons (the lucide set only has outlines).
import { AddressBook, BookOpen, CalendarCheck, Gear, ChartLineUp, Handshake, Lightning, Medal, Receipt, RocketLaunch, Tag, Ticket, Trophy, Users, UsersThree, VideoCamera, Wallet } from "@phosphor-icons/react";
import { StoreIcon } from "@/components/dashboard/store-icon";
import { cn } from "@/lib/utils";
import { hasFeature, isAcademy } from "@/lib/site";

// payouts: only on the marketplace; an academy is paid straight into its own gateway.
const all = [
  { href: "/dashboard", label: "Get started", icon: RocketLaunch, exact: true },
  { href: "/dashboard/offers", label: "Offers", icon: Tag, module: "offers" },
  { href: "/dashboard/courses", label: "Courses", icon: BookOpen, module: "courses" },
  { href: "/dashboard/storefront", label: "Storefront", icon: StoreIcon, module: "storefront" },
  { href: "/dashboard/coupons", label: "Coupons", icon: Ticket, module: "coupons" },
  { href: "/dashboard/workshops", label: "Workshops", icon: VideoCamera, module: "workshops" },
  // HashCal (see src/lib/hashcal.js): only where it is switched on, and never for the demo school.
  {
    label: "Bookings",
    icon: CalendarCheck,
    module: "bookings",
    feature: "hashcal",
    children: [
      { href: "/dashboard/bookings", label: "Bookings", not: "/dashboard/bookings/pages" },
      { href: "/dashboard/bookings/pages", label: "Booking pages" },
    ],
  },
  { href: "/dashboard/certificates", label: "Certificates", icon: Medal, module: "certificates" },
  { href: "/dashboard/community", label: "Community", icon: Users, module: "community" },
  {
    label: "Automations",
    icon: Lightning,
    module: "automations",
    children: [
      // The email editor pages are under /dashboard/automations/<email>, so only the WhatsApp page is left out.
      { href: "/dashboard/automations", label: "Email Automation", not: "/dashboard/automations/whatsapp" },
      {
        label: "Whatsapp Automation",
        children: [
          { href: "/dashboard/automations/whatsapp/templates", label: "Templates" },
          { href: "/dashboard/automations/whatsapp/events", label: "Events Personalisation" },
          { href: "/dashboard/automations/whatsapp/account", label: "Account Management" },
        ],
      },
    ],
  },
  {
    label: "Gamification",
    icon: Trophy,
    module: "gamification",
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
    module: "affiliates",
    children: [{ href: "/dashboard/affiliates", label: "Affiliates" }],
  },
  { href: "/dashboard/leads", label: "Leads", icon: AddressBook, module: "leads" },
  { href: "/dashboard/students", label: "Students", icon: UsersThree, module: "students" },
  { href: "/dashboard/orders", label: "Orders", icon: Receipt, module: "orders" },
  { href: "/dashboard/earnings", label: "Earnings", icon: Wallet, module: "earnings", payouts: true },
  // ownerOnly: billing is for the school's owner, not shown to a team member who was given modules.
  { href: "/dashboard/usage", label: "Usage & billing", icon: ChartLineUp, ownerOnly: true },
  { href: "/dashboard/settings", label: "Settings", icon: Gear },
];

const items = all.filter((item) => !(item.payouts && isAcademy()) && !(item.feature && !hasFeature(item.feature)));

const row = "flex shrink-0 items-center gap-4 rounded-xl px-2.5 py-2.5 text-base font-medium transition";
const idle = "text-[#656565] hover:bg-muted hover:text-slate-900";
const current = "bg-brand-50 font-semibold text-slate-900";

// Whether the page shown is this menu entry, or one of the pages under it.
const matches = (c, pathname) => (c.children ? c.children.some((x) => matches(x, pathname)) : (c.exact ? pathname === c.href : pathname.startsWith(c.href)) && !(c.not && pathname.startsWith(c.not)));

// The pages under a menu item. One of them can have pages of its own, which it opens and closes like the item does.
function Pages({ items, pathname, deep = false }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((c) => (
        <li key={c.href ?? c.label} className="shrink-0">
          {c.children ? <SubGroup item={c} pathname={pathname} /> : <PageLink item={c} active={matches(c, pathname)} deep={deep} />}
        </li>
      ))}
    </ul>
  );
}

function PageLink({ item, active, deep }) {
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium transition", deep ? "pl-16" : "pl-11", active ? current : idle)}>
      <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", active ? "bg-primary" : "bg-slate-400")} />
      {item.label}
    </Link>
  );
}

function SubGroup({ item, pathname }) {
  const inside = matches(item, pathname);
  const [chosen, setChosen] = useState(null);
  const open = chosen ?? inside;
  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={() => setChosen(!open)} aria-expanded={open} className={cn("flex w-full items-center gap-3 rounded-xl px-2.5 py-2 pl-11 text-left text-sm font-medium transition", idle, inside && "font-semibold text-slate-900")}>
        <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", inside ? "bg-primary" : "bg-slate-400")} />
        <span className="flex-1">{item.label}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition", open && "rotate-180")} aria-hidden />
      </button>
      {open && <Pages items={item.children} pathname={pathname} deep />}
    </div>
  );
}

// A menu item with pages under it. It is open while one of those pages is shown, and can be opened or
// closed by clicking it.
function Group({ item, pathname }) {
  const inside = item.children.some((c) => matches(c, pathname));
  // null = the creator has not chosen, so it follows the page.
  const [chosen, setChosen] = useState(null);
  const open = chosen ?? inside;
  const Icon = item.icon;
  return (
    <div className="flex shrink-0 flex-col gap-1">
      <button type="button" onClick={() => setChosen(!open)} aria-expanded={open} data-tour={item.label.toLowerCase()} className={cn(row, "w-full text-left", inside && !open ? current : idle, inside && "font-semibold text-slate-900")}>
        <Icon weight="fill" className={cn("h-6 w-6 shrink-0", inside ? "text-brand-600" : "text-[#656565]")} aria-hidden />
        <span className="flex-1">{item.label}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition", open && "rotate-180")} aria-hidden />
      </button>
      {open && <Pages items={item.children} pathname={pathname} />}
    </div>
  );
}

// allowed: the modules a team member may use, or null for everything (the owner, or an Admin member).
// isOwner: false for any team member, Admin included, so owner-only pages (billing) are not listed for them.
export function DashboardNav({ allowed = null, isOwner = true, demo = false }) {
  const pathname = usePathname();
  const byOwner = items.filter((item) => (isOwner || !item.ownerOnly) && !(demo && item.feature));
  const shown = allowed ? byOwner.filter((item) => !item.module || allowed.includes(item.module)) : byOwner;
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1">
      {shown.map((item) => {
        if (item.children) return <Group key={item.label} item={item} pathname={pathname} />;
        const { href, label, icon: Icon, exact } = item;
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            data-tour={href.split("/").pop() === "dashboard" ? "home" : href.split("/").pop()}
            className={cn(
              "flex shrink-0 items-center gap-4 rounded-xl px-2.5 py-2.5 text-base font-medium transition",
              active
                ? "bg-brand-50 font-semibold text-slate-900"
                : "text-[#656565] hover:bg-muted hover:text-slate-900"
            )}
          >
            <Icon weight="fill" className={cn("h-6 w-6 shrink-0", active ? "text-brand-600" : "text-[#656565]")} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
