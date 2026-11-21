"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

// A "Resources (2)" button for the bar under the lesson. The list opens as a panel above the bar,
// over the lesson, so the lesson area keeps its full size. `children` is the list of files (made on
// the server, because the download links are signed there).
export function ResourcesToggle({ count, children }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "inline-flex h-10 items-center rounded-lg border px-4 text-sm font-semibold transition",
          open ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
        )}
      >
        Resources ({count})
      </button>
      {open && (
        // Positioned against the bar under the lesson (the nearest positioned parent): it spans that
        // bar's width and opens upwards.
        <section aria-label="Resources" className="absolute inset-x-0 bottom-full z-30 max-h-[60vh] overflow-y-auto border-t border-slate-200 bg-surface px-4 pb-4 pt-3 shadow-[0_-8px_24px_rgba(15,23,42,0.12)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Resources ({count})</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close resources" className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {children}
        </section>
      )}
    </>
  );
}
