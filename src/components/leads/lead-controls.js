"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, Download, Eye, GraduationCap, MessageCircle, Phone, Plug, Trash2, UserRound, X } from "lucide-react";
import { Dialog as DrawerPrimitive } from "@base-ui/react/dialog";
import { exportLeads, newLeadAddress, removeLead, saveLeadNotes, setLeadStatus } from "@/app/dashboard/leads/actions";
import { useRunner } from "@/components/courses/use-runner";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CallLog } from "@/components/leads/call-log";
import { LeadFiles } from "@/components/leads/lead-files";
import { TagEditor } from "@/components/leads/lead-tags";
import { AssignSelect } from "@/components/leads/lead-selection";
import { LEAD_STATUSES, leadStatus, whatsappNumber } from "@/lib/lead-meta";
import { cn } from "@/lib/utils";

// The same square grey buttons as the Offers list.
const square =
  "flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-expanded:bg-slate-300";
const btn = "inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted disabled:opacity-50";

// Call and WhatsApp for a lead's number. Without a number they are shown but cannot be used. `labels` adds their names
// (the drawer); without it they are the square icons of the table.
export function ContactButtons({ phone, labels = false }) {
  const items = [
    { key: "call", label: "Call", icon: Phone, href: phone ? `tel:${phone}` : null },
    { key: "wa", label: "WhatsApp", icon: MessageCircle, href: phone ? `https://wa.me/${whatsappNumber(phone)}` : null, external: true },
  ];
  return items.map(({ key, label, icon: Icon, href, external }) => {
    const cls = labels ? btn : square;
    const inner = (
      <>
        <Icon className={labels ? "h-4 w-4" : "h-5 w-5"} aria-hidden />
        {labels && label}
      </>
    );
    return href ? (
      <a key={key} href={href} aria-label={label} title={label} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={cls}>
        {inner}
      </a>
    ) : (
      <span key={key} aria-disabled="true" aria-label={`${label} (no phone number)`} title="No phone number" className={cn(cls, "cursor-not-allowed opacity-40")}>
        {inner}
      </span>
    );
  });
}

export function StatusSelect({ id, status, label }) {
  const { run, pending } = useRunner();
  const now = leadStatus(status);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Status of ${label}: ${now.label}`}
        disabled={pending}
        className={cn("inline-flex h-9 min-w-36 items-center justify-between gap-2 whitespace-nowrap rounded-full pl-3 pr-2.5 text-[13px] font-semibold outline-none transition hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60", now.cls)}
      >
        <span className="flex items-center gap-2">
          <span aria-hidden className={cn("h-2 w-2 rounded-full", now.dot)} />
          {now.label}
        </span>
        <ChevronDown className="h-4 w-4 opacity-70" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52 p-1.5">
        {LEAD_STATUSES.map((s) => (
          <DropdownMenuItem
            key={s.key}
            className={cn("gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium", s.key === now.key && "bg-muted")}
            onClick={() => s.key !== now.key && run(() => setLeadStatus(id, s.key), { success: "Status saved" })}
          >
            <span aria-hidden className={cn("h-2.5 w-2.5 rounded-full", s.dot)} />
            {s.label}
            {s.key === now.key && <Check className="ml-auto h-4 w-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Everything known about one lead, with the school's own notes, in a drawer from the right like "Create Coupon".
// `rows` are [label, value] pairs ready to show.
export function LeadDetails({ id, title, status, rows, notes, courses, phone = null, calls = [], followUp = null, people = [], assignedId = null, canAssign = false, assignments = [], files = [], tags = [], allTags = [], showAssign = false, canDelete = true, icon = false }) {
  const { run, pending } = useRunner();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(notes);
  const [tab, setTab] = useState("details"); // "details" | "calls" | "files"
  return (
    <>
      <button
        type="button"
        onClick={() => (setDraft(notes), setTab("details"), setOpen(true))}
        aria-label={icon ? `View ${title}` : undefined}
        title={icon ? "View details" : undefined}
        className={icon ? square : "break-words text-left font-semibold hover:text-brand-600 hover:underline"}
      >
        {icon ? <Eye className="h-5 w-5" aria-hidden /> : title}
      </button>
      <DrawerPrimitive.Root open={open} onOpenChange={setOpen}>
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Backdrop className="drawer-backdrop fixed inset-0 z-50 bg-black/40" />
          <DrawerPrimitive.Popup className="drawer-panel fixed inset-y-0 right-0 z-50 flex flex-col bg-background shadow-2xl outline-none" style={{ width: "min(52rem, 100%)" }}>
            <div className="flex items-center gap-4 border-b border-border px-6 py-5 sm:px-8">
              <DrawerPrimitive.Close type="button" aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200/60">
                <X className="h-5 w-5" aria-hidden />
              </DrawerPrimitive.Close>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <UserRound className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Lead details</p>
                <div className="flex items-center gap-2">
                  <DrawerPrimitive.Title className="truncate text-2xl font-semibold tracking-tight">{title}</DrawerPrimitive.Title>
                  {courses && <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap text-brand-700">Existing student</span>}
                </div>
              </div>
            </div>

            <div role="tablist" aria-label="Lead" className="flex gap-6 border-b border-border px-6 sm:px-8">
              {[
                ["details", "Details"],
                ["calls", calls.length ? `Calls (${calls.length})` : "Calls"],
                ["files", files.length ? `Files (${files.length})` : "Files"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={cn("-mb-px border-b-2 px-1 py-3 text-base font-medium transition", tab === key ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-foreground")}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "files" ? (
              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8">
                <LeadFiles id={id} files={files} canDelete={canDelete} />
              </div>
            ) : tab === "calls" ? (
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
                <div className="flex flex-wrap gap-2">
                  <ContactButtons phone={phone} labels />
                </div>
                <CallLog id={id} calls={calls} followUp={followUp} />
              </div>
            ) : (
            <>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
              {courses && (
                <div className="flex items-start gap-3 rounded-xl border border-brand-600/30 bg-brand-50 px-4 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                    <GraduationCap className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-brand-700">Existing student</p>
                    <p className="text-sm text-slate-600">Already enrolled in</p>
                    <ul className="mt-1 space-y-0.5 text-base font-medium text-slate-900">
                      {courses.map((course, i) => (
                        <li key={i} className="break-words">{course}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              <div className={`grid gap-3 ${showAssign ? "grid-cols-2" : ""}`}>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <StatusSelect id={id} status={status} label={title} />
                </div>
                {showAssign && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
                    <span className="text-sm text-muted-foreground">Assigned to</span>
                    <AssignSelect id={id} assignedId={assignedId} people={people} canAssign={canAssign} label={title} />
                  </div>
                )}
              </div>
              <TagEditor id={id} tags={tags} allTags={allTags} />
              <dl className="divide-y divide-border rounded-xl border border-border">
                {rows.map(([label, value]) => (
                  <div key={label} className="grid gap-1 px-4 py-3.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
                    <dt className="break-words text-sm text-muted-foreground">{label}</dt>
                    <dd className="whitespace-pre-wrap break-words text-base">{value}</dd>
                  </div>
                ))}
              </dl>
              <label className="block text-sm font-medium text-slate-700">
                Notes
                <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={5000} rows={5} placeholder="Write what you discussed or what to do next" className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-base font-normal outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-5 sm:px-8">
              <Button type="button" size="lg" className="h-12 min-w-32 px-7 text-base" disabled={pending || draft === notes} onClick={() => run(() => saveLeadNotes(id, draft), { success: "Notes saved" })}>
                Save notes
              </Button>
              {canDelete && (
                <button
                  type="button"
                  disabled={pending}
                  className={cn(btn, "text-destructive")}
                  onClick={async () => {
                    if (await askConfirm({ title: "Delete lead", message: `Are you sure you want to delete ${title}?` })) run(() => removeLead(id), { success: "Lead deleted", onDone: () => setOpen(false) });
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden /> Delete
                </button>
              )}
            </div>
            </>
            )}
          </DrawerPrimitive.Popup>
        </DrawerPrimitive.Portal>
      </DrawerPrimitive.Root>
    </>
  );
}

export function LeadRowActions(props) {
  const { run, pending } = useRunner();
  const { id, title, canDelete = true } = props;
  return (
    <div className="flex items-center justify-end gap-2">
      <ContactButtons phone={props.phone} />
      <LeadDetails {...props} icon />
      {canDelete && (
        <button
          type="button"
          aria-label={`Delete ${title}`}
          title="Delete"
          disabled={pending}
          className={cn(square, "text-destructive")}
          onClick={async () => {
            if (await askConfirm({ title: "Delete lead", message: `Are you sure you want to delete ${title}?` })) run(() => removeLead(id), { success: "Lead deleted" });
          }}
        >
          <Trash2 className="h-5 w-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function ExportLeads({ filters = {} }) {
  const { run, pending } = useRunner();
  const download = ({ csv }) => {
    const link = document.createElement("a");
    // The mark at the start makes Excel read the file as UTF-8.
    link.href = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
    link.download = "leads.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <button type="button" disabled={pending} onClick={() => run(() => exportLeads(filters), { onDone: download })} className={btn}>
      <Download className="h-4 w-4" aria-hidden /> Export
    </button>
  );
}

export function ConnectLeads({ url }) {
  const { run, pending } = useRunner();
  const example = `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Asha","email":"asha@example.com","phone":"+919812345678","source":"Website"}'`;
  const copy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Select the text and copy it.");
    }
  };
  return (
    <Dialog>
      <DialogTrigger className={btn}>
        <Plug className="h-4 w-4" aria-hidden /> Connect
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Connect your forms</DialogTitle>
          <DialogDescription>Send a POST request to this address and the lead appears here. Keep it secret: anyone who has it can add leads.</DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2">
          <code className="min-w-0 flex-1 break-all rounded-lg bg-muted p-3 text-xs">{url}</code>
          <button type="button" onClick={() => copy(url)} className={btn}>
            <Copy className="h-4 w-4" aria-hidden /> Copy
          </button>
        </div>
        <p className="text-sm text-muted-foreground">
          Send JSON or an HTML form with <b>email</b> or <b>phone</b>. You can also send name, source, interest and message. Any other field is saved with the lead.
        </p>
        <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">{example}</pre>
        <button
          type="button"
          disabled={pending}
          className="justify-self-start text-sm font-medium text-destructive hover:underline disabled:opacity-50"
          onClick={async () => {
            if (await askConfirm({ title: "Replace address", message: "The old address stops working at once, so every form that uses it must be updated. Replace it?" })) run(newLeadAddress, { success: "New address ready" });
          }}
        >
          Replace this address
        </button>
      </DialogContent>
    </Dialog>
  );
}
