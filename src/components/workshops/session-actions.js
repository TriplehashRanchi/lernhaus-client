"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Copy, Download, RotateCw, Search } from "lucide-react";
import { toast } from "@/components/toast";
import { exportRegistrants, extendOccurrence, hostLink } from "@/app/dashboard/workshops/actions";
import { cn } from "@/lib/utils";

export async function copyText(text, done = "Link copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Could not copy.");
  }
}

// "Join as host": opens the meeting in a new tab with a fresh host link. On from 15 minutes before the start.
export function JoinHostButton({ occurrenceId, state, className }) {
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true);
    const tab = window.open("", "_blank");
    const res = await hostLink(occurrenceId).catch(() => ({ error: "Network problem. Please try again." }));
    setBusy(false);
    if (!res?.ok) {
      tab?.close();
      toast.error(res?.error ?? "Could not open the meeting.");
      return;
    }
    if (tab) tab.location.href = res.url;
    else window.location.href = res.url;
  }
  if (state === "ended") return <span className={cn("inline-flex h-10 items-center rounded-lg bg-slate-100 px-4 text-[15px] font-semibold text-slate-500", className)}>Ended</span>;
  return (
    <button
      type="button"
      onClick={join}
      disabled={state !== "open" || busy}
      title={state === "open" ? "Start the session" : "Opens 15 minutes before the session starts"}
      className={cn(
        "inline-flex h-10 items-center justify-center rounded-lg bg-brand-600 px-4 text-[15px] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-400",
        className
      )}
    >
      {busy ? "Opening…" : "Join as host"}
    </button>
  );
}

// "Extend duration": 15 or 30 more minutes for a session that has not ended.
export function ExtendButtons({ occurrenceId, disabled }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function extend(minutes) {
    startTransition(async () => {
      const res = await extendOccurrence(occurrenceId, minutes).catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Network problem. Please try again.");
      toast.success(`Extended by ${minutes} minutes`);
      router.refresh();
    });
  }
  return (
    <div className="flex flex-wrap gap-3">
      {[15, 30].map((m) => (
        <button
          key={m}
          type="button"
          disabled={disabled || pending}
          onClick={() => extend(m)}
          className="h-10 rounded-lg bg-brand-600 px-4 text-[15px] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {m} minutes
        </button>
      ))}
    </div>
  );
}

export function CopyLink({ text, children, className }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <a href={text} target="_blank" rel="noreferrer" className="min-w-0 break-all text-brand-700 hover:underline">
        {children ?? text}
      </a>
      <button type="button" aria-label="Copy link" title="Copy link" onClick={() => copyText(text)} className="shrink-0 rounded p-1 text-slate-500 hover:bg-muted hover:text-slate-900">
        <Copy className="h-4 w-4" aria-hidden />
      </button>
    </span>
  );
}

export function CopyOfferLink({ path }) {
  return (
    <button type="button" onClick={() => copyText(`${window.location.origin}${path}`)} className="text-[15px] font-medium text-brand-700 hover:underline">
      Copy link
    </button>
  );
}

const PAGE = 20;

// Page numbers to show: always the first and last, the current one with its neighbours, and "…" for the gaps.
function pageList(current, pages) {
  const keep = new Set([1, pages, current - 1, current, current + 1].filter((n) => n >= 1 && n <= pages));
  const out = [];
  let last = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - last > 1) out.push(`gap-${n}`);
    out.push(n);
    last = n;
  }
  return out;
}

// "Registrations": the total, a search, refresh, export, and the people who may join.
export function Registrants({ workshopId, people }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [refreshing, startRefresh] = useTransition();
  const [exporting, startExport] = useTransition();

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return people;
    return people.filter((p) => [p.name, p.email, p.phone].some((v) => String(v ?? "").toLowerCase().includes(t)));
  }, [people, q]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * PAGE, current * PAGE);

  function exportAll() {
    startExport(async () => {
      const res = await exportRegistrants(workshopId).catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Could not export.");
      const url = URL.createObjectURL(new Blob(["﻿" + res.csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "workshop-registrants.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  return (
    <div className="space-y-4">
      <div className="w-60 rounded-xl border border-border px-4 py-3">
        <p className="text-sm text-muted-foreground">Total Registrations</p>
        <p className="mt-1 text-2xl font-semibold">{people.length}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, phone or email"
            aria-label="Search registrants"
            className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-[15px] outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
        </div>
        <button
          type="button"
          aria-label="Refresh"
          title="Refresh"
          onClick={() => startRefresh(() => router.refresh())}
          className="flex h-11 w-12 items-center justify-center rounded-lg bg-slate-200 text-slate-800 hover:bg-slate-300/60"
        >
          <RotateCw className={cn("h-5 w-5", refreshing && "animate-spin")} aria-hidden />
        </button>
        <button
          type="button"
          onClick={exportAll}
          disabled={exporting || people.length === 0}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-slate-200 px-4 text-[15px] font-semibold text-slate-800 hover:bg-slate-300/60 disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden /> {exporting ? "Exporting…" : "Export all registrants"}
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead className="border-b border-border bg-slate-50 text-sm">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Customer
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Contact
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Registered On
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-muted-foreground">
                    {people.length === 0 ? "No one has registered yet. Buyers of the linked offers show up here." : "No one matches this search."}
                  </td>
                </tr>
              ) : (
                rows.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3">
                      {p.phone && (
                        <span className="flex items-center gap-1 text-brand-700">
                          {p.phone}
                          <button type="button" aria-label="Copy phone" onClick={() => copyText(p.phone, "Phone copied")} className="rounded p-1 text-slate-500 hover:bg-muted">
                            <Copy className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-brand-700">
                        {p.email}
                        <button type="button" aria-label="Copy email" onClick={() => copyText(p.email, "Email copied")} className="rounded p-1 text-slate-500 hover:bg-muted">
                          <Copy className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{p.registeredOn}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {shown.length > 0 && (
          <nav aria-label="Registrations pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
            <p className="text-muted-foreground">
              Showing {(current - 1) * PAGE + 1}–{Math.min(current * PAGE, shown.length)} of {shown.length}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={current <= 1}
                onClick={() => setPage(current - 1)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              {pageList(current, pages).map((n) =>
                typeof n === "string" ? (
                  <span key={n} className="px-1 text-muted-foreground" aria-hidden>
                    …
                  </span>
                ) : (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Page ${n}`}
                    aria-current={n === current ? "page" : undefined}
                    onClick={() => setPage(n)}
                    className={cn(
                      "h-9 min-w-9 rounded-lg border px-2.5 font-medium tabular-nums transition",
                      n === current ? "border-brand-600 bg-brand-600 text-white" : "border-border hover:bg-muted"
                    )}
                  >
                    {n}
                  </button>
                )
              )}
              <button
                type="button"
                aria-label="Next page"
                disabled={current >= pages}
                onClick={() => setPage(current + 1)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
