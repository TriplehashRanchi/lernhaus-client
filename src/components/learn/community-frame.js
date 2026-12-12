"use client";

import { createContext, useContext, useState } from "react";
import { Menu, X } from "lucide-react";
import { StudentMobileNav } from "@/components/learn/mobile-nav";

// The student community's frame. From the md breakpoint up the channel menu is the left sidebar. On a phone it
// slides in from the left over the page, opened with the round button left of the page title (MenuToggle, like the
// mobile app's Community screen), and closes when a link in it is tapped. The bottom bar (Community, Courses...) is shown on a phone too.
const OpenMenu = createContext(null);

// The round menu button that sits left of a page's title ("Feed", a channel's name) on a phone and opens the channel
// menu. It shows nothing outside the student community, and on tablet and desktop, where the sidebar is always there.
export function MenuToggle() {
  const open = useContext(OpenMenu);
  if (!open) return null;
  return (
    <button type="button" onClick={open} aria-label="Open community menu" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 active:bg-slate-200/60 md:hidden">
      <Menu className="h-5 w-5" aria-hidden />
    </button>
  );
}

export function CommunityFrame({ menu, children }) {
  const [open, setOpen] = useState(false);
  return (
    <OpenMenu.Provider value={() => setOpen(true)}>
    <div className="flex flex-1 flex-col md:h-[calc(100vh-73px)] md:flex-none md:flex-row md:overflow-hidden">
      {open && <div className="fixed inset-0 z-50 bg-slate-900/45 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside
        onClick={(e) => e.target.closest("a") && setOpen(false)}
        className={
          "side-scroll bg-background max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:w-[84%] max-md:max-w-80 max-md:overflow-y-auto max-md:rounded-r-[1.25rem] max-md:transition-transform max-md:duration-200 " +
          "md:h-full md:w-80 md:shrink-0 md:overflow-y-auto md:border-r md:border-border " +
          (open ? "max-md:translate-x-0" : "max-md:-translate-x-full")
        }
      >
        <div className="flex items-center justify-between px-4 pt-4 md:hidden">
          <p className="text-xl font-bold">Community</p>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="px-2 py-3 md:py-4">{menu}</div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 max-md:pb-28 sm:px-8 sm:py-8 md:h-full md:overflow-y-auto">
        {children}
      </main>
      <StudentMobileNav />
    </div>
    </OpenMenu.Provider>
  );
}
