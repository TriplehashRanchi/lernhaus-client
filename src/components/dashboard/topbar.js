"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TextLogo } from "@/components/logo";
// Filled icons for the tabs (the lucide set only has outlines).
import { BookOpen as BookOpenFilled, Stack, Users, VideoCamera } from "@phosphor-icons/react";
import {
  BadgePlus,
  Bell,
  BookOpen,
  LayoutGrid,
  LogOut,
  Settings,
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
import { MobileMenu } from "@/components/dashboard/mobile-menu";
import { StoreIcon } from "@/components/dashboard/store-icon";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-provider";

const tabs = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: Stack,
    match: (p) =>
      p.startsWith("/dashboard") &&
      !p.startsWith("/dashboard/courses") &&
      !p.startsWith("/dashboard/workshops") &&
      !p.startsWith("/dashboard/community") &&
      !p.startsWith("/dashboard/storefront"),
  },
  { href: "/dashboard/community", label: "Community", icon: Users, module: "community", match: (p) => p.startsWith("/dashboard/community") },
  { href: "/dashboard/workshops", label: "Workshops", icon: VideoCamera, module: "workshops", match: (p) => p.startsWith("/dashboard/workshops") },
  { href: "/dashboard/courses", label: "Courses", icon: BookOpenFilled, module: "courses", match: (p) => p.startsWith("/dashboard/courses") },
  { href: "/dashboard/storefront", label: "Storefront", icon: StoreIcon, module: "storefront", match: (p) => p.startsWith("/dashboard/storefront") },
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
  "flex h-10 w-10 shrink-0 items-center sm:h-11 sm:w-11 justify-center rounded-full bg-slate-100 text-slate-700 outline-none transition hover:bg-slate-200/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-slate-200";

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

// menu: what the phone drawer shows (on wider screens the sidebar is always there).
export function DashboardTopbar({ menu }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { name, avatarUrl, slug, allowed = null } = user ?? {};
  // A team member sees only the modules they were given (allowed = null means all of them).
  const may = (module) => !allowed || allowed.includes(module);

  // A grid with equal columns: every tab, and so its hover background, is as wide as the widest one.
  // On a phone the same tabs are a second row under the bar, sharing its width.
  const sectionTabs = (className) => (
    <nav aria-label="Sections" className={cn("auto-cols-fr grid-flow-col items-stretch", className)}>
      {tabs.filter((t) => !t.module || may(t.module)).map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative isolate flex min-w-0 flex-col items-center justify-center gap-1.5 border-b-[3px] px-0.5 pt-1 transition before:absolute before:inset-x-0 before:inset-y-1.5 before:-z-10 before:rounded-lg before:transition md:min-w-24 md:px-4",
              active
                ? "border-brand-600 text-brand-600 hover:before:bg-muted"
                : "border-transparent text-[#656565] hover:text-slate-900 hover:before:bg-muted"
            )}
          >
            <Icon weight="fill" className="h-5 w-5 md:h-6 md:w-6" aria-hidden />
            <span className="max-w-full truncate text-[10px] font-semibold uppercase md:text-xs md:tracking-[0.14em]">{label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-[72px] items-stretch justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-1">
          {menu && <MobileMenu>{menu}</MobileMenu>}
          <Link href="/dashboard" className="flex min-w-0 items-center">
            <TextLogo className="h-7 sm:h-9" />
          </Link>
        </div>

        {sectionTabs("hidden md:grid")}

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Quick actions" className={roundButton}>
              <LayoutGrid className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 p-2">
              <p className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">Quick actions</p>
              {may("offers") && (
                <DropdownMenuItem render={<Link href="/dashboard/offers/new" />} className={rowClass}>
                  <RowIcon>
                    <BadgePlus className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  Create offer
                </DropdownMenuItem>
              )}
              {may("courses") && (
                <DropdownMenuItem render={<Link href="/dashboard/courses?new=1" />} className={rowClass}>
                  <RowIcon>
                    <BookOpen className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  Create course
                </DropdownMenuItem>
              )}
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
              <Avatar className="size-10 sm:size-11">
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
      {sectionTabs("grid h-14 border-t border-border md:hidden")}
      <form id="signout-form" action="/auth/signout" method="post" hidden />
    </header>
  );
}
