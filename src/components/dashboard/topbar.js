"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgePlus,
  Bell,
  BookOpen,
  GraduationCap,
  Layers,
  LayoutGrid,
  LogOut,
  Settings,
  Tag,
  User,
  UserCog,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-provider";

const tabs = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: Layers,
    match: (p) =>
      p.startsWith("/dashboard") && !p.startsWith("/dashboard/courses") && !p.startsWith("/dashboard/offers"),
  },
  { href: "/dashboard/offers", label: "Offers", icon: Tag, match: (p) => p.startsWith("/dashboard/offers") },
  { href: "/dashboard/courses", label: "Courses", icon: BookOpen, match: (p) => p.startsWith("/dashboard/courses") },
  { href: "/learn", label: "My learning", icon: GraduationCap, match: (p) => p.startsWith("/learn") },
];

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// Round grey buttons on the right of the bar (apps, notifications).
const roundButton =
  "flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 outline-none transition hover:bg-slate-200 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-slate-200";

// A menu row with its icon in a grey circle.
const rowClass = "gap-4 rounded-xl px-3 py-2.5 text-base font-medium";
function RowIcon({ children, tone = "default" }) {
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
        tone === "danger" ? "bg-red-100 text-red-600" : "bg-slate-100 text-slate-800"
      )}
    >
      {children}
    </span>
  );
}

export function DashboardTopbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { name, avatarUrl, slug } = user ?? {};

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-[72px] items-stretch justify-between gap-4 px-4 sm:px-6">
        <Link href="/dashboard" className="flex items-center text-xl font-semibold tracking-tight text-brand-700">
          Creator Platform
        </Link>

        <nav aria-label="Sections" className="hidden items-stretch gap-3 md:flex">
          {tabs.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-w-24 flex-col items-center justify-center gap-1.5 border-b-[3px] px-4 pt-1 transition",
                  active
                    ? "border-brand-600 text-brand-600"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                )}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.25 : 2} aria-hidden />
                <span className="text-xs font-semibold uppercase tracking-[0.14em]">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Quick actions" className={roundButton}>
              <LayoutGrid className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 p-2">
              <p className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">Quick actions</p>
              <DropdownMenuItem render={<Link href="/dashboard/offers/new" />} className={rowClass}>
                <RowIcon>
                  <BadgePlus className="h-5 w-5" aria-hidden />
                </RowIcon>
                Create offer
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/dashboard/courses?new=1" />} className={rowClass}>
                <RowIcon>
                  <BookOpen className="h-5 w-5" aria-hidden />
                </RowIcon>
                Create course
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/dashboard/settings" />} className={rowClass}>
                <RowIcon>
                  <Settings className="h-5 w-5" aria-hidden />
                </RowIcon>
                Settings
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Notifications" className={roundButton}>
              <Bell className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-2">
              <p className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">Notifications</p>
              <p className="px-3 pb-4 pt-2 text-sm text-muted-foreground">
                You&apos;re all caught up. New sales and student activity will show up here.
              </p>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Account menu"
              className="rounded-full outline-none transition hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Avatar className="size-11">
                {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                <AvatarFallback className="bg-brand-100 text-sm font-semibold text-brand-700">
                  {initials(name)}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-3">
              <div className="flex items-center gap-4 px-2 py-3">
                <Avatar className="size-14">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                  <AvatarFallback className="bg-brand-100 text-lg font-semibold text-brand-700">
                    {initials(name)}
                  </AvatarFallback>
                </Avatar>
                <p className="min-w-0 truncate text-xl font-semibold">{name}</p>
              </div>
              <div className="mt-1 space-y-1">
                <DropdownMenuItem render={<Link href={`/c/${slug}`} target="_blank" />} className={rowClass}>
                  <RowIcon>
                    <User className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  View profile
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/dashboard/settings" />} className={rowClass}>
                  <RowIcon>
                    <UserCog className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  My account
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-2" />
                <DropdownMenuItem
                  variant="destructive"
                  className={cn(rowClass, "bg-red-50 text-red-600 focus:bg-red-100")}
                  onClick={() => document.getElementById("signout-form")?.requestSubmit()}
                >
                  <RowIcon tone="danger">
                    <LogOut className="h-5 w-5" aria-hidden />
                  </RowIcon>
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
