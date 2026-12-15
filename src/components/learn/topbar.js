"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { TextLogo } from "@/components/logo";
import { Bell, LogOut, UserCircle } from "lucide-react";
// Filled icons for the tabs (the lucide set only has outlines).
import { GraduationCap, Handshake, Storefront, Users, VideoCamera } from "@phosphor-icons/react";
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
  "flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 outline-none transition hover:bg-slate-200/60 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-slate-200";

// The avatar and its menu (name, e-mail, Logout), shared by the student top bar and the lesson page's bar.
export function AccountMenu() {
  const { user } = useAuth();
  const { name, email, avatarUrl } = user ?? {};
  const router = useRouter();
  return (
    <>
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
        <DropdownMenuSeparator className="my-2" />
        <DropdownMenuItem className="mb-1.5 gap-4 rounded-xl px-3 py-2.5 text-base font-medium text-slate-700" onClick={() => router.push("/learn/account")}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <UserCircle className="h-5 w-5" aria-hidden />
          </span>
          My account
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          className="gap-4 rounded-xl bg-red-50 px-3 py-2.5 text-base font-medium text-red-600 focus:bg-red-100"
          onClick={() => document.getElementById("signout-form")?.requestSubmit()}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
            <LogOut className="h-5 w-5" aria-hidden />
          </span>
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
      <form id="signout-form" action="/auth/signout" method="post" hidden />
    </>
  );
}

// A lesson page has its own top bar (see LessonTopbar), so the student bar stays out of it.
// (My account's pages, /learn/account/..., are not lessons.)
export const isLessonPath = (pathname) =>
  /^\/learn\/[^/]+\/[^/]+/.test(pathname) && !pathname.startsWith("/learn/community") && !pathname.startsWith("/learn/account/");

export function StudentTopbar() {
  const pathname = usePathname();
  const { user } = useAuth();

  // A course page and a lesson page both belong to "My courses".
  const onCertificates = pathname.startsWith("/learn/certificates");
  const onCommunity = pathname.startsWith("/learn/community");
  const onAchievements = pathname.startsWith("/learn/achievements");
  const onAffiliate = pathname.startsWith("/learn/affiliate");
  const onAccount = pathname.startsWith("/learn/account");
  const onStorefront = pathname.startsWith("/learn/storefront");
  const onWorkshops = pathname.startsWith("/learn/workshops");
  // An affiliate with no course gets only the Affiliate tab.
  const home = user?.affiliateOnly ? "/learn/affiliate" : "/learn";
  const allTabs = [
    { href: "/learn/community", label: "Community", icon: Users, active: onCommunity },
    { href: "/learn",label: "My courses", icon: GraduationCap, active: pathname.startsWith("/learn") && !onCertificates && !onCommunity && !onAchievements && !onAffiliate && !onAccount && !onStorefront && !onWorkshops },
    { href: "/learn/workshops", label: "Workshops", icon: VideoCamera, active: onWorkshops },
    ...(user?.storefrontSlug ? [{ href: "/learn/storefront", label: "Storefront", icon: Storefront, active: onStorefront }] : []),
    ...(user?.isAffiliate ? [{ href: "/learn/affiliate", label: "Affiliate", icon: Handshake, active: onAffiliate }] : []),
  ];
  const tabs = user?.affiliateOnly ? allTabs.filter((t) => t.href === home) : allTabs;

  if (isLessonPath(pathname)) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-[72px] items-stretch justify-between gap-4 px-4 sm:px-6">
        <Link href={home} className="flex items-center">
          <TextLogo className="h-9" />
        </Link>

        {/* A grid with equal columns: every tab, and so its hover background, is as wide as the widest one. */}
        <nav aria-label="Sections" className="hidden items-stretch md:grid md:auto-cols-fr md:grid-flow-col">
          {tabs.map(({ href, label, icon: Icon, active }) => (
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

          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
