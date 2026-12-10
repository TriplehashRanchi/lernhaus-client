"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TextLogo } from "@/components/logo";
import { Bell, LogOut } from "lucide-react";
// Filled icons for the tabs (the lucide set only has outlines).
import { Receipt, SealCheck, Stack, Wallet } from "@phosphor-icons/react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-provider";
import { isAcademy } from "@/lib/site";

// The same bar as the creator dashboard: tall bar, icon tabs with an underline, round grey buttons
// and an account menu. The bell lists the work waiting for the admin.
const allTabs = [
  { href: "/admin", label: "Overview", icon: Stack, exact: true },
  { href: "/admin/payouts", label: "Payouts", icon: Wallet, payouts: true },
  { href: "/admin/creators", label: "Payout details", icon: SealCheck, payouts: true },
  { href: "/admin/orders", label: "Orders", icon: Receipt },
];
// Payouts exist only on the marketplace.
const tabs = isAcademy() ? allTabs.filter((t) => !t.payouts) : allTabs;

const roundButton =
  "relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 outline-none transition hover:bg-slate-200/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-slate-200";
const rowClass = "gap-4 rounded-xl px-3 py-2.5 text-base font-medium";

function initials(name) {
  return (name || "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function AdminTopbar({ waiting = {} }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { name, email } = user ?? {};
  const alerts = [
    (waiting.payouts ?? 0) > 0 && { href: "/admin/payouts", text: `${waiting.payouts} payout ${waiting.payouts === 1 ? "request is" : "requests are"} waiting to be sent` },
    (waiting.details ?? 0) > 0 && { href: "/admin/creators", text: `${waiting.details} payout ${waiting.details === 1 ? "detail is" : "details are"} waiting for verification` },
  ].filter(Boolean);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-[72px] items-stretch justify-between gap-4 px-4 sm:px-6">
        <Link href="/admin" className="flex items-center">
          <TextLogo className="h-9" /> <span className="ml-2 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-brand-700">Admin</span>
        </Link>

        {/* A grid with equal columns: every tab, and so its hover background, is as wide as the widest one. */}
        <nav aria-label="Sections" className="hidden items-stretch md:grid md:auto-cols-fr md:grid-flow-col">
          {tabs.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative isolate flex min-w-24 flex-col items-center justify-center gap-1.5 border-b-[3px] px-4 pt-1 transition before:absolute before:inset-x-0 before:inset-y-1.5 before:-z-10 before:rounded-lg before:transition",
                  active ? "border-brand-600 text-brand-600 hover:before:bg-muted" : "border-transparent text-[#656565] hover:text-slate-900 hover:before:bg-muted"
                )}
              >
                <Icon weight="fill" className="h-6 w-6" aria-hidden />
                <span className="text-xs font-semibold uppercase tracking-[0.14em]">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Notifications" className={roundButton}>
              <Bell className="h-5 w-5" aria-hidden />
              {alerts.length > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-slate-100" aria-hidden />}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-2">
              <p className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">Waiting for you</p>
              {alerts.length === 0 ? (
                <p className="px-3 pb-4 pt-2 text-sm text-muted-foreground">You&apos;re all caught up. Nothing is waiting.</p>
              ) : (
                alerts.map((a) => (
                  <DropdownMenuItem key={a.href} render={<Link href={a.href} />} className="rounded-xl px-3 py-2.5 text-sm font-medium">
                    {a.text}
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account menu"
              className="rounded-full outline-none transition hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Avatar className="size-11">
                <AvatarFallback className="bg-brand-100 text-sm font-semibold text-brand-700">{initials(name || email)}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-3">
              <div className="flex items-center gap-4 px-2 py-3">
                <Avatar className="size-14">
                  <AvatarFallback className="bg-brand-100 text-lg font-semibold text-brand-700">{initials(name || email)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-xl font-semibold">{name || "Admin"}</p>
                  <p className="truncate text-sm text-muted-foreground">{email}</p>
                </div>
              </div>
              <div className="mt-1 space-y-1">
                <DropdownMenuItem
                  variant="destructive"
                  className={cn(rowClass, "bg-red-50 text-red-600 focus:bg-red-100")}
                  onClick={() => document.getElementById("signout-form")?.requestSubmit()}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                    <LogOut className="h-5 w-5" aria-hidden />
                  </span>
                  Logout
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <form id="signout-form" action="/auth/signout" method="post" hidden />
    </header>
  );
}
