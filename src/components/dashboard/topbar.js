"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ExternalLink, LogOut, UserCog } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-provider";

const tabs = [
  { href: "/dashboard", label: "Dashboard", match: (p) => p.startsWith("/dashboard") && !p.startsWith("/dashboard/courses") && !p.startsWith("/dashboard/offers") },
  { href: "/dashboard/offers", label: "Offers", match: (p) => p.startsWith("/dashboard/offers") },
  { href: "/dashboard/courses", label: "Courses", match: (p) => p.startsWith("/dashboard/courses") },
  { href: "/learn", label: "My learning", match: (p) => p.startsWith("/learn") },
];

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function DashboardTopbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { name, email, avatarUrl, slug } = user ?? {};

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="text-lg font-semibold tracking-tight text-brand-700">
          Creator Platform
        </Link>

        <nav aria-label="Sections" className="hidden items-stretch gap-2 self-stretch md:flex">
          {tabs.map((t) => {
            const active = t.match(pathname);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center border-b-2 px-4 text-sm font-semibold uppercase tracking-wide transition",
                  active
                    ? "border-brand-600 text-brand-700"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Account menu"
            className="flex items-center gap-2 rounded-full p-1 pr-2 outline-none transition hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Avatar>
              {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
              <AvatarFallback className="bg-brand-100 text-xs font-semibold text-brand-700">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 p-2">
            <div className="flex items-center gap-3 px-2 py-2">
              <Avatar size="lg">
                {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
                <AvatarFallback className="bg-brand-100 font-semibold text-brand-700">
                  {initials(name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-semibold">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{email}</p>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href={`/c/${slug}`} target="_blank" />} className="gap-3 py-2">
              <ExternalLink aria-hidden /> View my page
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/dashboard/settings" />} className="gap-3 py-2">
              <UserCog aria-hidden /> My account
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              className="gap-3 py-2"
              onClick={() => document.getElementById("signout-form")?.requestSubmit()}
            >
              <LogOut aria-hidden /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <form id="signout-form" action="/auth/signout" method="post" hidden />
    </header>
  );
}
