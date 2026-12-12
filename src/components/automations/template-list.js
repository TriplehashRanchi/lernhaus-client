"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Filter, SquarePen } from "lucide-react";
import { toggleAutomation } from "@/app/dashboard/automations/actions";
import { useRunner } from "@/components/courses/use-runner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AUTOMATIONS } from "@/lib/automation-meta";
import { cn } from "@/lib/utils";

function Switch({ on, disabled, label, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60", on ? "bg-primary" : "bg-slate-300")}
    >
      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition", on ? "translate-x-5.5" : "translate-x-0.5")} />
    </button>
  );
}

const FILTERS = [
  { value: "all", label: "All" },
  { value: "on", label: "Enabled" },
  { value: "off", label: "Disabled" },
];

// The same headings, column dividers and square buttons as the Offers and Coupons tables.
const divider = "relative px-4 py-5 text-center font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";
const square =
  "inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50";

// Every automatic email with its switch and its editor.
export function TemplateList({ templates }) {
  const { run, pending } = useRunner();
  const [filter, setFilter] = useState("all");
  const shown = templates.filter((t) => filter === "all" || t.enabled === (filter === "on"));

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <h2 className="px-6 pb-4 pt-6 text-2xl font-semibold tracking-tight">Templates</h2>
      <div className="overflow-x-auto border-t border-border">
        <table className="stack-table w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-base">
              <th scope="col" className="px-6 py-5 font-semibold">
                Template Type
              </th>
              <th scope="col" className={cn(divider, "w-44")}>
                <span className="flex items-center justify-center gap-1">
                  Enabled
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={`Filter by enabled: ${FILTERS.find((f) => f.value === filter).label}`}
                      className={cn("flex h-7 w-7 items-center justify-center rounded outline-none hover:bg-muted hover:text-slate-900 focus-visible:ring-3 focus-visible:ring-ring/50", filter === "all" ? "text-slate-500" : "text-brand-600")}
                    >
                      <Filter className="h-4 w-4" aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44 p-1.5">
                      {FILTERS.map((f) => (
                        <DropdownMenuItem key={f.value} className="justify-between rounded-lg px-3 py-2" onClick={() => setFilter(f.value)}>
                          {f.label}
                          {filter === f.value && <Check className="h-4 w-4" aria-hidden />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              </th>
              <th scope="col" className={cn(divider, "w-36")}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t) => {
              const meta = AUTOMATIONS[t.kind];
              const edit = `/dashboard/automations/${meta.slug}`;
              return (
                <tr key={t.kind} className="border-b border-border last:border-0">
                  <td className="px-6 py-5 align-middle">
                    <Link href={edit} className="text-lg font-semibold leading-snug text-foreground hover:text-brand-700 hover:underline">
                      {meta.title}
                    </Link>
                  </td>
                  <td data-label="Enabled" className="px-4 py-5 text-center align-middle">
                    <Switch
                      on={t.enabled}
                      disabled={pending}
                      label={`${meta.title}: ${t.enabled ? "on" : "off"}`}
                      onClick={() => run(() => toggleAutomation(t.kind, !t.enabled), { success: t.enabled ? `${meta.title} turned off` : `${meta.title} turned on` })}
                    />
                  </td>
                  <td className="px-4 py-5 text-center align-middle">
                    <Link href={edit} aria-label={`Edit ${meta.title}`} title="Edit" className={square}>
                      <SquarePen className="h-5 w-5" aria-hidden />
                    </Link>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={3} className="px-6 py-12 text-center text-sm text-muted-foreground">
                  No emails are {filter === "on" ? "enabled" : "disabled"}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
