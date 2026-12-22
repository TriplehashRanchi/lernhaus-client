"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy, Eye, LayoutGrid, List, MoreVertical, Plus, RefreshCw } from "lucide-react";
import { refreshWhatsapp } from "@/app/dashboard/automations/whatsapp-actions";
import { ChatBackdrop, WhatsappBubble } from "@/components/automations/whatsapp-preview";
import { useRunner } from "@/components/courses/use-runner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CATEGORIES, TEMPLATE_STATUS, WHATSAPP_EVENTS } from "@/lib/whatsapp-meta";
import { cn } from "@/lib/utils";

const NEW = "/dashboard/automations/whatsapp/templates/new";
const divider = "relative px-4 py-5 text-center font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";
// The two buttons of a row, joined into one control so they never wrap or drift apart.
const joined = "inline-flex overflow-hidden rounded-lg border border-border text-sm font-medium";
const part = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap px-3.5";

const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label ?? value;

function Status({ status }) {
  const state = TEMPLATE_STATUS[status] ?? { text: status, cls: "bg-slate-100 text-slate-600" };
  return <span className={cn("inline-block shrink-0 rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide", state.cls)}>{state.text}</span>;
}

// The school's WhatsApp templates, as cards or as a table.
//   templates: [{ id, kind, name, category, body, buttonText, buttonUrl, headerType, headerUrl, headerName, status, rejectedReason, created }]
//   connected: the school's number can send (templates can be created)
export function WhatsappTemplates({ templates, connected }) {
  const { run, pending } = useRunner();
  const [view, setView] = useState("grid");
  const [open, setOpen] = useState(null);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4 pt-6">
        <h2 className="text-2xl font-semibold tracking-tight">Templates</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="flex rounded-lg border border-border p-0.5">
            {[
              { value: "grid", label: "Grid", icon: LayoutGrid },
              { value: "list", label: "List", icon: List },
            ].map(({ value, label, icon: Icon }) => (
              <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium", view === value ? "bg-brand-50 text-slate-900" : "text-slate-600 hover:text-slate-900")}>
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </button>
            ))}
          </div>
          {connected && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => run(refreshWhatsapp, { success: "Up to date" })} className="h-9 gap-2">
              <RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} aria-hidden /> Sync
            </Button>
          )}
          {connected && (
            <Link href={NEW} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:opacity-90">
              <Plus className="h-4 w-4" aria-hidden /> Create new template
            </Link>
          )}
        </div>
      </div>

      {templates.length === 0 ? (
        <div className="border-t border-border px-6 py-16 text-center">
          <p className="text-lg font-semibold">No templates yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {connected ? "Write your first message and send it to WhatsApp for approval." : "Connect your WhatsApp number first. Then you can write your messages here."}
          </p>
          <Link href={connected ? NEW : "/dashboard/automations/whatsapp/account"} className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:opacity-90">
            {connected ? "Create new template" : "Connect WhatsApp"}
          </Link>
        </div>
      ) : view === "grid" ? (
        <ul className="grid gap-5 border-t border-border p-6 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <li key={t.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
              <div className="space-y-2.5 px-5 pb-4 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words text-lg font-semibold leading-snug">{t.name}</p>
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label={`Actions for ${t.name}`} className="-mr-2 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 outline-none hover:bg-muted hover:text-slate-900 focus-visible:ring-3 focus-visible:ring-ring/50">
                      <MoreVertical className="h-5 w-5" aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48 p-1.5">
                      {connected && (
                        <DropdownMenuItem className="gap-2.5 rounded-lg px-3 py-2.5 text-base" render={<Link href={`${NEW}?clone=${t.id}`} />}>
                          <Copy className="h-4 w-4" aria-hidden /> Clone
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem className="gap-2.5 rounded-lg px-3 py-2.5 text-base" onClick={() => setOpen(t)}>
                        <Eye className="h-4 w-4" aria-hidden /> View Content
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Status status={t.status} />
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{categoryLabel(t.category)}</span>
                </div>
              </div>
              {/* The message as a small WhatsApp chat: the day, then the bubble. */}
              <button type="button" onClick={() => setOpen(t)} aria-label={`View the content of ${t.name}`} className="flex flex-1 cursor-pointer flex-col text-left outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50">
                <ChatBackdrop className="flex h-72 w-full flex-1 flex-col items-start gap-3 overflow-hidden py-3 pl-6 pr-4">
                  <span className="self-center rounded-md bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 shadow-[0_1px_1px_rgba(0,0,0,0.08)]">Today</span>
                  <WhatsappBubble body={t.body} buttonText={t.buttonText} header={t.headerType ? { type: t.headerType, url: t.headerUrl, name: t.headerName } : null} clamp />
                </ChatBackdrop>
              </button>
              <div className="flex items-center justify-between gap-3 bg-[#054d44] px-5 py-2.5 text-xs font-semibold text-white">
                <span className="truncate uppercase tracking-wide">{WHATSAPP_EVENTS[t.kind]?.title ?? t.kind}</span>
                <span className="shrink-0 font-normal text-white/70">{t.created}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto border-t border-border">
          <table className="stack-table w-full min-w-[62rem] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-base">
                <th scope="col" className="px-6 py-5 font-semibold">
                  Template Name
                </th>
                <th scope="col" className={cn(divider, "w-32")}>
                  Category
                </th>
                <th scope="col" className={cn(divider, "w-56")}>
                  Template For
                </th>
                <th scope="col" className={cn(divider, "w-32")}>
                  Status
                </th>
                <th scope="col" className={cn(divider, "w-36")}>
                  Created At
                </th>
                <th scope="col" className={cn(divider, "w-72")}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.id} className="border-b border-border last:border-0">
                  <td className="break-words px-6 py-4 text-base font-semibold">{t.name}</td>
                  <td data-label="Category" className="px-4 py-4 text-center">
                    {categoryLabel(t.category)}
                  </td>
                  <td data-label="Template For" className="px-4 py-4 text-center">
                    {WHATSAPP_EVENTS[t.kind]?.title ?? t.kind}
                  </td>
                  <td data-label="Status" className="px-4 py-4 text-center">
                    <Status status={t.status} />
                  </td>
                  <td data-label="Created At" className="px-4 py-4 text-center text-muted-foreground">
                    {t.created}
                  </td>
                  <td data-label="Actions" className="px-4 py-4 text-center">
                    <div className="flex justify-center">
                      <div className={joined}>
                        {connected && (
                          <Link href={`${NEW}?clone=${t.id}`} className={cn(part, "border-r border-border text-slate-700 hover:bg-muted hover:text-slate-900")}>
                            <Copy className="h-4 w-4 shrink-0" aria-hidden /> Clone
                          </Link>
                        )}
                        <button type="button" onClick={() => setOpen(t)} className={cn(part, "text-brand-700 hover:bg-brand-50")}>
                          <Eye className="h-4 w-4 shrink-0" aria-hidden /> View content
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={Boolean(open)} onOpenChange={(next) => !next && setOpen(null)}>
        {open && (
          <DialogContent className="max-w-md gap-4 p-6 ring-0 sm:max-w-md">
            <DialogTitle className="text-xl font-semibold">Template Preview</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <span className="break-all font-medium text-slate-900">{open.name}</span>
              <Status status={open.status} />
            </DialogDescription>
            <ChatBackdrop className="max-h-[60vh] overflow-y-auto rounded-xl pl-6">
              <WhatsappBubble body={open.body} buttonText={open.buttonText} header={open.headerType ? { type: open.headerType, url: open.headerUrl, name: open.headerName } : null} />
            </ChatBackdrop>
            {open.rejectedReason && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">WhatsApp&apos;s reason: {open.rejectedReason}</p>}
            <p className="text-xs text-muted-foreground">The details in the message are examples. Each student gets their own.</p>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
