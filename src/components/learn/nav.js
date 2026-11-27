"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, GraduationCap, MessagesSquare, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

// Same sidebar styling as the creator dashboard.
export function StudentNav() {
  const pathname = usePathname();
  const items = [
    { href: "/learn", label: "My courses", icon: GraduationCap },
    { href: "/learn/community", label: "Community", icon: MessagesSquare },
    { href: "/learn/certificates", label: "Certificates", icon: Award },
    { href: "/learn/achievements", label: "Achievements", icon: Trophy },
  ];
  return (
    <nav aria-label="Student" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label, icon: Icon }) => {
        // A course page and a lesson page both belong to "My courses".
        const special = items.slice(1).find((i) => pathname.startsWith(i.href));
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
