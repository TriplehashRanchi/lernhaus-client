"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, Bell, GraduationCap, LogOut, MessagesSquare, Trophy } from "lucide-react";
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

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// Same look as the creator top bar: tall bar, icon tabs with an underline, round grey buttons.
const roundButton =
  "flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 outline-none transition hover:bg-slate-200 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-slate-200";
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

export function StudentTopbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { name, email, avatarUrl } = user ?? {};

  // A course page and a lesson page both belong to "My courses".
  const onCertificates = pathname.startsWith("/learn/certificates");
  const onCommunity = pathname.startsWith("/learn/community");
  const onAchievements = pathname.startsWith("/learn/achievements");
  const tabs = [
    { href: "/learn", label: "My courses", icon: GraduationCap, active: pathname.startsWith("/learn") && !onCertificates && !onCommunity && !onAchievements },
    { href: "/learn/community", label: "Community", icon: MessagesSquare, active: onCommunity },
    { href: "/learn/certificates", label: "Certificates", icon: Award, active: onCertificates },
    { href: "/learn/achievements", label: "Achievements", icon: Trophy, active: onAchievements },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-[72px] items-stretch justify-between gap-4 px-4 sm:px-6">
        <Link href="/learn" className="flex items-center text-xl font-semibold tracking-tight text-brand-700">
          Creator Platform
        </Link>

        <nav aria-label="Sections" className="hidden items-stretch gap-3 md:flex">
          {tabs.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-24 flex-col items-center justify-center gap-1.5 border-b-[3px] px-4 pt-1 transition",
                active ? "border-brand-600 text-brand-600" : "border-transparent text-slate-500 hover:text-slate-900"
              )}
            >
              <Icon className="h-6 w-6" strokeWidth={active ? 2.25 : 2} aria-hidden />
              <span className="text-xs font-semibold uppercase tracking-[0.14em]">{label}</span>
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Notifications" className={roundButton}>
              <Bell className="h-5 w-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-2">
              <p className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">Notifications</p>
              <p className="px-3 pb-4 pt-2 text-sm text-muted-foreground">
                You&apos;re all caught up. New lessons and updates will show up here.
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
                <AvatarFallback className="bg-brand-100 text-sm font-semibold text-brand-700">{initials(name)}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-3">
              <div className="flex items-center gap-4 px-2 py-3">
                <Avatar className="size-14">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                  <AvatarFallback className="bg-brand-100 text-lg font-semibold text-brand-700">{initials(name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-xl font-semibold">{name}</p>
                  <p className="truncate text-sm text-muted-foreground">{email}</p>
                </div>
              </div>
              <div className="mt-1 space-y-1">
                <DropdownMenuItem render={<Link href="/learn" />} className={rowClass}>
                  <RowIcon>
                    <GraduationCap className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  My courses
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/learn/community" />} className={rowClass}>
                  <RowIcon>
                    <MessagesSquare className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  Community
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/learn/certificates" />} className={rowClass}>
                  <RowIcon>
                    <Award className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  Certificates
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/learn/achievements" />} className={rowClass}>
                  <RowIcon>
                    <Trophy className="h-5 w-5" aria-hidden />
                  </RowIcon>
                  Achievements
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
