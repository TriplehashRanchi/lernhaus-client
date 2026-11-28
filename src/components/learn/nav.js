"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, GraduationCap, Handshake, MessagesSquare, Search, Trophy } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

// The sidebar's course search. An affiliate with no course has nothing to search.
export function StudentSearch() {
  const { user } = useAuth();
  if (user?.affiliateOnly) return null;
  return (
    <form action="/learn" role="search" className="relative hidden border-b border-border px-4 py-4 md:block">
      <Search className="pointer-events-none absolute left-8 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" aria-hidden />
      <input
        type="search"
        name="q"
        placeholder="Search…"
        aria-label="Search my courses"
        className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
      />
    </form>
  );
}

// Same sidebar styling as the creator dashboard.
export function StudentNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const allItems = [
    { href: "/learn", label: "My courses", icon: GraduationCap },
    { href: "/learn/community", label: "Community", icon: MessagesSquare },
    { href: "/learn/certificates", label: "Certificates", icon: Award },
    { href: "/learn/achievements", label: "Achievements", icon: Trophy },
    ...(user?.isAffiliate ? [{ href: "/learn/affiliate", label: "Affiliate", icon: Handshake }] : []),
  ];
  // An affiliate with no course gets only the Affiliate item.
  const items = user?.affiliateOnly ? allItems.filter((i) => i.href === "/learn/affiliate") : allItems;
  return (
    <nav aria-label="Student" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label, icon: Icon }) => {
        // A course page and a lesson page both belong to "My courses".
        const special = items.find((i) => i.href !== "/learn" && pathname.startsWith(i.href));
        const active = href === "/learn" ? !special && pathname.startsWith("/learn") : special?.href === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-4 rounded-xl px-4 py-3 text-base font-medium transition md:text-[17px]",
              active ? "bg-brand-50 font-semibold text-slate-900" : "text-slate-600 hover:bg-muted hover:text-slate-900"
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
