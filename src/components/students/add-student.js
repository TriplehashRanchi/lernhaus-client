"use client";

import { useState } from "react";
import { Check, ChevronDown, CircleMinus, Plus } from "lucide-react";
import { addStudents } from "@/app/dashboard/students/actions";
import { useRunner } from "@/components/courses/use-runner";
import { toast } from "@/components/toast";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const field = "h-12 w-full rounded-lg border border-border bg-background px-4 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50";
const CODES = [
  ["India", "+91"],
  ["United States", "+1"],
  ["United Kingdom", "+44"],
  ["United Arab Emirates", "+971"],
  ["Saudi Arabia", "+966"],
  ["Singapore", "+65"],
  ["Australia", "+61"],
  ["Nepal", "+977"],
  ["Bangladesh", "+880"],
  ["Sri Lanka", "+94"],
];
const blank = () => ({ id: Math.random().toString(36).slice(2), name: "", email: "", code: "+91", phone: "" });
const MAX = 50;

// "Add student": the coach gives one course to one or more people by hand. A new email gets an account, and each
// student is emailed a link to log in.
export function AddStudent({ offers }) {
  const { run, pending } = useRunner();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(() => [blank()]);
  const [picked, setPicked] = useState([]); // the ticked offers' ids

  const change = (id, key, value) => setRows((r) => r.map((x) => (x.id === id ? { ...x, [key]: value } : x)));
  const reset = () => (setRows([blank()]), setPicked([]));

  const chosen = offers.filter((o) => picked.includes(o.id));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const submit = (e) => {
    e.preventDefault();
    if (!picked.length) return toast.error("Select an offer first.");
    run(() => addStudents({ offerIds: picked, students: rows.map(({ name, email, code, phone }) => ({ name, email, code, phone })) }), {
      onDone: (res) => {
        setOpen(false);
        reset();
        const n = res.added === 1 ? "1 student" : `${res.added} students`;
        toast.success(`${n} added${res.skipped ? `, ${res.skipped} already had the course` : ""}`);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (setOpen(v), !v && reset())}>
      <DialogTrigger className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50">
        <Plus className="h-4 w-4" aria-hidden /> Add student
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] gap-0 overflow-hidden p-0 ring-0 sm:max-w-5xl">
        <form onSubmit={submit} className="flex max-h-[92vh] flex-col">
          <DialogHeader className="border-b border-border px-6 py-5 sm:px-8">
            <DialogTitle className="text-xl">Add students</DialogTitle>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6 sm:px-8">
            {rows.map((r, i) => (
              <div key={r.id} className="grid items-center gap-3 md:grid-cols-[1fr_1fr_1fr_2rem]">
                <input aria-label={`Student ${i + 1} name`} value={r.name} onChange={(e) => change(r.id, "name", e.target.value)} placeholder="e.g. John Doe" autoComplete="off" className={field} />
                <input aria-label={`Student ${i + 1} email`} type="email" value={r.email} onChange={(e) => change(r.id, "email", e.target.value)} placeholder="e.g. johndoe@gmail.com" autoComplete="off" className={field} />
                <div className="flex h-12 min-w-0 items-center rounded-lg border border-border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label={`Student ${i + 1} country code`} className="flex h-full shrink-0 items-center gap-1.5 rounded-l-lg border-r border-border bg-muted/50 pl-3.5 pr-2.5 text-base font-medium outline-none hover:bg-muted">
                      {r.code}
                      <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="max-h-72 w-60 p-1.5">
                      {CODES.map(([country, code]) => (
                        <DropdownMenuItem key={country} onClick={() => change(r.id, "code", code)} className="gap-2 rounded-md px-2.5 py-2 text-sm">
                          <span className="min-w-0 flex-1 truncate">{country}</span>
                          <span className="text-muted-foreground">{code}</span>
                          {code === r.code && <Check className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <input aria-label={`Student ${i + 1} phone`} type="tel" value={r.phone} onChange={(e) => change(r.id, "phone", e.target.value)} placeholder="e.g. 8889997770" autoComplete="off" className="h-full min-w-0 flex-1 rounded-r-lg bg-transparent px-3.5 text-base outline-none placeholder:text-slate-500" />
                </div>
                {rows.length > 1 ? (
                  <button type="button" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))} aria-label={`Remove student ${i + 1}`} className="justify-self-start text-red-500 hover:text-red-600">
                    <CircleMinus className="h-6 w-6" aria-hidden />
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}

            {rows.length < MAX && (
              <button type="button" onClick={() => setRows((x) => [...x, blank()])} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-dashed border-border px-4 text-sm font-medium hover:bg-muted/50">
                <Plus className="h-4 w-4" aria-hidden /> Add Another
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-border px-6 py-5 sm:flex-row sm:items-center sm:px-8">
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Offers" className={`${field} flex items-center justify-between gap-3 text-left sm:max-w-sm ${chosen.length ? "" : "text-slate-500"}`}>
                <span className="truncate">{chosen.length === 0 ? "Select offers" : chosen.length === 1 ? chosen[0].title : `${chosen.length} offers selected`}</span>
                <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" sideOffset={8} className="max-h-72 w-(--anchor-width) p-1.5">
                {offers.length === 0 && <p className="px-2.5 py-2 text-sm text-muted-foreground">No published offers with courses yet.</p>}
                {offers.map((o) => (
                  <DropdownMenuCheckboxItem key={o.id} checked={picked.includes(o.id)} onCheckedChange={() => toggle(o.id)} className="rounded-md px-2.5 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{o.title}</span>
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <button type="submit" disabled={pending} className="h-12 rounded-lg bg-primary px-8 text-base font-semibold text-primary-foreground disabled:opacity-50 sm:ml-auto">
              {pending ? "Adding…" : "Add students"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
