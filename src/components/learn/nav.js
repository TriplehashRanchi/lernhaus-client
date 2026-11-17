"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, Layers } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

// Same sidebar styling as the creator dashboard.
export function StudentNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const items = [
    { href: "/learn", label: "My courses", icon: GraduationCap },
    ...(user?.isCreator ? [{ href: "/dashboard", label: "Creator dashboard", icon: Layers }] : []),
  ];
  return (
    <nav aria-label="Student" className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/learn" && pathname.startsWith("/learn");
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
