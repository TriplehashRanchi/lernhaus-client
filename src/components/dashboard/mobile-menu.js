"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// The dashboard menu on a phone: a button in the top bar that opens the sidebar as a drawer from the left.
// Following any link in it closes the drawer.
export function MobileMenu({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label="Menu" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-800 outline-none transition hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 md:hidden">
        <Menu className="h-6 w-6" aria-hidden />
      </DialogTrigger>
      <DialogContent
        className="left-0 top-0 flex h-dvh w-[min(20rem,85vw)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 sm:max-w-none data-open:slide-in-from-left data-closed:slide-out-to-left data-open:zoom-in-100 data-closed:zoom-out-100"
        onClick={(e) => e.target.closest("a") && setOpen(false)}
      >
        <DialogTitle className="shrink-0 border-b border-border px-4 py-4 text-base font-semibold">Menu</DialogTitle>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
