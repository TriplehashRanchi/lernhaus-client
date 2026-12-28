"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { searchDashboard } from "@/app/dashboard/search-actions";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { hasFeature, isAcademy } from "@/lib/site";

// Pages that can be jumped to by name. module = the team permission needed; owner = owner only.
const ALL_PAGES = [
  { title: "Get started", href: "/dashboard" },
  { title: "Offers", href: "/dashboard/offers", module: "offers" },
  { title: "Courses", href: "/dashboard/courses", module: "courses" },
  { title: "Storefront", href: "/dashboard/storefront", module: "storefront" },
  { title: "Coupons", href: "/dashboard/coupons", module: "coupons" },
  { title: "Workshops", href: "/dashboard/workshops", module: "workshops" },
  { title: "Bookings", href: "/dashboard/bookings", module: "bookings", feature: "hashcal" },
  { title: "Booking pages", href: "/dashboard/bookings/pages", module: "bookings", feature: "hashcal" },
  { title: "Certificates", href: "/dashboard/certificates", module: "certificates" },
  { title: "Community", href: "/dashboard/community", module: "community" },
  { title: "Automations", href: "/dashboard/automations", module: "automations" },
  { title: "Gamification points", href: "/dashboard/gamification", module: "gamification" },
  { title: "Badges", href: "/dashboard/gamification/badges", module: "gamification" },
  { title: "Leaderboard", href: "/dashboard/gamification/leaderboard", module: "gamification" },
  { title: "Gamification settings", href: "/dashboard/gamification/settings", module: "gamification" },
  { title: "Affiliates", href: "/dashboard/affiliates", module: "affiliates" },
  { title: "Students", href: "/dashboard/students", module: "students" },
  { title: "Orders", href: "/dashboard/orders", module: "orders" },
  { title: "Earnings", href: "/dashboard/earnings", module: "earnings", payouts: true },
  { title: "Settings", href: "/dashboard/settings" },
  { title: "Profile", href: "/dashboard/settings/profile" },
  { title: "Payment details", href: "/dashboard/settings/payout", owner: true, payouts: true },
  { title: "Team", href: "/dashboard/settings/team", owner: true },
  { title: "Update number or email", href: "/dashboard/settings/account" },
];
// Earnings and payout details exist only on the marketplace.
const PAGES = ALL_PAGES.filter((p) => !(p.payouts && isAcademy()) && !(p.feature && !hasFeature(p.feature)));

// allowed: the modules a team member may use, or null for everything.
export function DashboardSearch({ allowed = null, isOwner = true, demo = false, className = "hidden md:block" }) {
  const router = useRouter();
  const input = useRef(null);
  const latest = useRef(0);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState({ q: "", groups: [], failed: false });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const q = query.trim();
  const needle = q.toLowerCase();
  const pages = needle
    ? PAGES.filter(
        (p) => p.title.toLowerCase().includes(needle) && (!p.module || !allowed || allowed.includes(p.module)) && (!p.owner || isOwner) && !(demo && p.feature)
      ).slice(0, 5)
    : [];
  const searching = q.length >= 2 && found.q !== q;
  const records = q.length >= 2 && found.q === q ? found.groups : [];
  const groups = [
    ...(pages.length ? [{ label: "Pages", items: pages.map((p) => ({ id: p.href, title: p.title, href: p.href })) }] : []),
    ...records,
  ];
  const flat = groups.flatMap((g) => g.items);

  // Waits for a pause in typing, and ignores an answer that arrives after a newer search.
  useEffect(() => {
    if (q.length < 2) return;
    const run = ++latest.current;
    const timer = setTimeout(async () => {
      try {
        const result = await searchDashboard(q);
        if (run === latest.current) setFound({ q, groups: result, failed: false });
      } catch {
        if (run === latest.current) setFound({ q, groups: [], failed: true });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  function go(item) {
    setOpen(false);
    setQuery("");
    input.current?.blur();
    router.push(item.href);
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      setOpen(false);
      input.current?.blur();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flat.length) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flat[active]) go(flat[active]);
    }
  }

  const showing = open && q.length > 0;
  let index = -1;

  return (
    <div role="search" className={cn("relative shrink-0 border-b border-border px-2 py-4", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-700" aria-hidden />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-expanded={showing}
          aria-controls="dashboard-search-results"
          aria-activedescendant={showing && flat[active] ? `search-result-${active}` : undefined}
          aria-label="Search your dashboard"
          autoComplete="off"
          placeholder="Search…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring"
        />
      </div>

      {showing && (
        <div
          id="dashboard-search-results"
          role="listbox"
          aria-label="Search results"
          // Keeps the box focused while a result is clicked.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-2 top-full z-40 -mt-2 max-h-[65vh] overflow-y-auto rounded-xl border border-border bg-background p-2 shadow-xl"
        >
          {groups.map((group) => (
            <div key={group.label} className="py-1">
              <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.label}</p>
              {group.items.map((item) => {
                const i = ++index;
                return (
                  <button
                    key={item.id}
                    id={`search-result-${i}`}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    tabIndex={-1}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(item)}
                    className={cn("block w-full rounded-lg px-2 py-2 text-left", i === active && "bg-brand-50")}
                  >
                    <span className="block truncate text-sm font-medium text-slate-900">{item.title}</span>
                    {item.note && <span className="block truncate text-xs text-muted-foreground">{item.note}</span>}
                  </button>
                );
              })}
            </div>
          ))}
          {searching && (
            <p className="flex items-center gap-2 px-2 py-2 text-sm text-muted-foreground">
              <Spinner size={14} label="Searching" /> Searching…
            </p>
          )}
          {!searching && found.failed && found.q === q && <p className="px-2 py-2 text-sm text-red-700">Search failed. Please try again.</p>}
          {!searching && !found.failed && groups.length === 0 && (
            <p className="px-2 py-3 text-center text-sm text-muted-foreground">
              {q.length < 2 ? "Type one more letter…" : `Nothing found for “${q}”.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
