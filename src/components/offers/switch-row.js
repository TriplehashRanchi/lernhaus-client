"use client";

import { Info } from "lucide-react";

// A setting with an on/off switch and a label. Switched on, its options open in a grey box below.
export function SwitchRow({ label, info, checked, onChange, children }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          onClick={() => onChange(!checked)}
          className={`relative h-6 w-11 shrink-0 rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 ${checked ? "bg-primary" : "bg-slate-300"}`}
        >
          <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
        </button>
        <span className="text-base font-medium">{label}</span>
        {info && <Info className="h-4 w-4 text-muted-foreground" aria-label={info} role="img">
          <title>{info}</title>
        </Info>}
      </div>
      {checked && <div className="mt-3 space-y-3 rounded-xl bg-muted/60 p-4">{children}</div>}
    </div>
  );
}
