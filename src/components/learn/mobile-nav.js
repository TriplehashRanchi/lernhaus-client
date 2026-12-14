"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { ChatsCircle, GraduationCap, Handshake, Medal, SquaresFour, Storefront, Trophy, VideoCamera } from "@phosphor-icons/react";
import { useAuth } from "@/components/auth-provider";
import { cn } from "@/lib/utils";

// The student menu on a phone, like the mobile app: a white pill floating at the bottom with Community, Courses,
// Storefront (only when the student has a school's course) and Menu, which opens a sheet with the other pages. From
// the md breakpoint up the sidebar is shown instead and this is hidden. A full-height chat hides the bar.
export function StudentMobileNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  // The sheet closes on Escape (and when one of its links is tapped).
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname.includes("/messages")) return null;

  const menuItems = [
    ...(user?.hasWorkshops ? [{ href: "/learn/workshops", label: "Workshops", icon: VideoCamera }] : []),
    { href: "/learn/achievements", label: "Achievements", icon: Trophy },
    { href: "/learn/certificates", label: "Certificates", icon: Medal },
    ...(user?.isAffiliate ? [{ href: "/learn/affiliate", label: "Affiliate", icon: Handshake }] : []),
  ];
  const inMenu = menuItems.some((i) => pathname.startsWith(i.href));
  const tabs = user?.affiliateOnly
    ? []
    : [
        { href: "/learn/community", label: "Community", icon: ChatsCircle, active: pathname.startsWith("/learn/community") },
        { href: "/learn", label: "Courses", icon: GraduationCap, active: !inMenu && pathname.startsWith("/learn") && !pathname.startsWith("/learn/community") && !pathname.startsWith("/learn/storefront") },
        ...(user?.storefrontSlug ? [{ href: "/learn/storefront", label: "Storefront", icon: Storefront, active: pathname.startsWith("/learn/storefront") }] : []),
      ];
  // The Menu tab is lit while the sheet is open or a page from it is showing.
  const menuActive = open || inMenu || (user?.affiliateOnly && pathname.startsWith("/learn"));
  const items = user?.affiliateOnly ? menuItems.filter((i) => i.href !== "/learn/achievements" && i.href !== "/learn/certificates") : menuItems;

  return (
    <div className="md:hidden">
      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/45" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="More" onClick={(e) => e.stopPropagation()} className="w-full rounded-t-[1.25rem] bg-background px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-2.5">
            <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-border" aria-hidden />
            <p className="mb-4 text-xl font-bold">More</p>
            <div className="grid grid-cols-3 gap-y-[18px]">
              {items.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setOpen(false)} className="flex flex-col items-center gap-2 active:opacity-70">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Icon weight="fill" className="h-7 w-7" aria-hidden />
                  </span>
                  <span className="max-w-full truncate text-[13px] font-semibold">{label}</span>
                </Link>
              ))}
            </div>
            <button
              type="button"
              onClick={() => document.getElementById("signout-form")?.requestSubmit()}
              className="mt-6 flex h-[50px] w-full items-center justify-center gap-2 rounded-lg bg-red-50 text-[15px] font-semibold text-red-600 active:opacity-70"
            >
              <LogOut className="h-5 w-5" aria-hidden />
              Log out
            </button>
          </div>
        </div>
      )}

      <nav aria-label="Student" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="pointer-events-auto flex gap-1 rounded-full bg-background p-1.5 shadow-[0_1px_2px_rgba(30,41,82,0.06),0_4px_16px_rgba(30,41,82,0.12)]">
          {tabs.map(({ href, label, icon: Icon, active }) => (
            <Tab key={href} label={label} active={active} href={href}>
              <Icon weight={active ? "fill" : "regular"} className="h-6 w-6" aria-hidden />
            </Tab>
          ))}
          <Tab label="Menu" active={menuActive} onClick={() => setOpen(true)}>
            <SquaresFour weight={menuActive ? "fill" : "regular"} className="h-6 w-6" aria-hidden />
          </Tab>
        </div>
      </nav>
    </div>
  );
}

function Tab({ label, active, href, onClick, children }) {
  const cls = cn(
    "flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition",
    active ? "bg-brand-100 text-brand-700" : "text-slate-500",
  );
  return href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className={cls}>
      {children}
      {label}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
      {label}
    </button>
  );
}
