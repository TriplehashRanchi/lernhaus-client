"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronDown, Info, Link2, MoreHorizontal, RotateCw, Video } from "lucide-react";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { EmptyState } from "@/components/empty-state";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { deleteOccurrence, deleteWorkshop } from "@/app/dashboard/workshops/actions";
import { WorkshopDrawer } from "@/components/workshops/workshop-drawer";
import { JoinHostButton } from "@/components/workshops/session-actions";
import { cn } from "@/lib/utils";

async function copy(text, done = "Link copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Could not copy the link.");
  }
}

// The Workshops list: date filter, "Schedule a workshop", and the sessions grouped by day. Each session has the
// customers' meeting link, "Join as host", the registration links of its offers and View details / Edit / Delete.
export function WorkshopsBoard({ tab, rows, offers, from, to, zoomReady, creator }) {
  const router = useRouter();
  const [drawer, setDrawer] = useState(null); // null, "new" or a workshop to edit
  const [refreshing, startRefresh] = useTransition();

  function filter(patch) {
    const p = new URLSearchParams({ ...(tab === "completed" ? { tab } : {}), from, to, ...patch });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    router.push(`/dashboard/workshops${p.size ? `?${p}` : ""}`);
  }

  // Sessions grouped under their day.
  const groups = [];
  for (const r of rows) {
    const last = groups[groups.length - 1];
    if (last?.day === r.day) last.rows.push(r);
    else groups.push({ day: r.day, rows: [r] });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
        <div className="flex h-11 w-full items-center gap-2 rounded-lg border border-border px-3 text-sm sm:w-auto">
          <label htmlFor="w-from" className="sr-only">
            Start date
          </label>
          <input id="w-from" type="date" value={from} max={to || undefined} onChange={(e) => filter({ from: e.target.value, page: "" })} className="min-w-0 flex-1 bg-transparent outline-none" />
          <span className="text-slate-400" aria-hidden>
            →
          </span>
          <label htmlFor="w-to" className="sr-only">
            End date
          </label>
          <input id="w-to" type="date" value={to} min={from || undefined} onChange={(e) => filter({ to: e.target.value, page: "" })} className="min-w-0 flex-1 bg-transparent outline-none" />
          <CalendarDays className="h-4 w-4 text-slate-500" aria-hidden />
        </div>
        {(from || to) && (
          <button type="button" onClick={() => filter({ from: "", to: "", page: "" })} className="text-sm font-medium text-brand-700 hover:underline">
            Clear dates
          </button>
        )}
        <button
          type="button"
          aria-label="Refresh"
          title="Refresh"
          onClick={() => startRefresh(() => router.refresh())}
          className="flex h-11 w-12 items-center justify-center rounded-lg bg-slate-200 text-slate-800 hover:bg-slate-300/60"
        >
          <RotateCw className={cn("h-5 w-5", refreshing && "animate-spin")} aria-hidden />
        </button>
        <button type="button" onClick={() => setDrawer("new")} className="ml-auto h-11 flex-1 rounded-lg bg-slate-950 px-5 sm:flex-none text-[15px] font-semibold text-white hover:bg-slate-800">
          Schedule a workshop
        </button>
      </div>

      <div className="space-y-4 px-4 pb-6 sm:px-6">
        {groups.length === 0 ? (
          <EmptyState
            icon={Video}
            title={tab === "upcoming" ? "No upcoming workshops" : "No completed workshops"}
            description={
              from || to
                ? "Nothing in these dates. Try other dates or clear them."
                : tab === "upcoming"
                  ? "Schedule a live session for the buyers of your offers. They see it under Workshops and join from there."
                  : "Sessions show up here once they are over."
            }
          />
        ) : (
          groups.map((g) => (
            <div key={g.day} className="space-y-4">
              <h2 className="rounded-md bg-slate-100 px-4 py-2.5 text-[15px] font-medium text-slate-700">{g.day}</h2>
              {g.rows.map((r) => (
                <Session key={r.id} row={r} onDetails={() => router.push(`/dashboard/workshops/${r.id}`)} onEdit={() => setDrawer(r.workshop)} />
              ))}
            </div>
          ))
        )}
      </div>

      <WorkshopDrawer
        open={drawer !== null}
        workshop={drawer === "new" ? null : drawer}
        offers={offers}
        zoomReady={zoomReady}
        creator={creator}
        onClose={() => setDrawer(null)}
      />
    </>
  );
}

function Session({ row, onDetails, onEdit }) {
  const { run, pending } = useAction();
  const w = row.workshop;
  const recurring = row.of > 1;
  const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-semibold transition";

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-border p-4 md:flex-row md:items-center">
      <div className="md:w-56 md:shrink-0">
        <p className="flex items-center gap-1.5 text-[17px] font-semibold">
          {row.time}
          <span title={`${row.zone}. The session runs until ${row.endTime}.`} className="relative text-slate-500">
            <Info className="h-4 w-4" aria-hidden />
            <span className="sr-only">Times are in {row.zone}</span>
          </span>
        </p>
        {recurring && (
          <p className="mt-0.5 text-[15px] text-slate-600">
            Occurrence {row.number} of {row.of}
          </p>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[17px] font-semibold">
          <a href={`/dashboard/workshops/${row.id}`} className="hover:underline">
            {w.title}
          </a>
        </h3>
        <p className="mt-0.5 text-sm text-slate-600">
          <button type="button" onClick={() => copy(w.meetingUrl, "Meeting link copied")} className="inline-flex items-center gap-1 text-[15px] text-brand-700 hover:underline">
            <Link2 className="h-4 w-4" aria-hidden /> Copy meeting link for customers
          </button>{" "}
          ({row.platformLabel}
          {recurring && w.platform !== "CUSTOM" ? " - recurring fixed link" : ""})
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <JoinHostButton occurrenceId={row.id} state={row.state} />

        <DropdownMenu>
          <DropdownMenuTrigger className={cn(btn, "border border-brand-600 text-brand-700 hover:bg-brand-50")}>
            <Link2 className="h-4 w-4" aria-hidden /> Registration Link <ChevronDown className="h-4 w-4" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-2">
            {row.registration.length === 0 ? (
              <p className="px-2 py-2 text-sm text-muted-foreground">No offer is linked.</p>
            ) : (
              row.registration.map((o) => (
                <DropdownMenuItem
                  key={o.id}
                  closeOnClick={false}
                  onClick={() => copy(`${window.location.origin}${o.path}`)}
                  className="flex items-start justify-between gap-3 border-b border-border px-2 py-3 last:border-0"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug">{o.title}</span>
                    <span className="mt-1 block text-sm">
                      {o.price} <span className="text-muted-foreground">{o.price === "Free" ? "" : "onetime"}</span>
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full border border-brand-600 px-3 py-0.5 text-xs font-semibold text-brand-700">Copy</span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`More actions for ${w.title}`} disabled={pending} className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 hover:bg-slate-300/60 aria-expanded:bg-slate-300">
            <MoreHorizontal className="h-5 w-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={onDetails}>View details</DropdownMenuItem>
            <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
            {recurring && (
              <DropdownMenuItem
                variant="destructive"
                onClick={async () => {
                  if (await askConfirm({ title: "Delete this session", message: `Delete occurrence ${row.number} of "${w.title}" on ${row.day}? The other sessions stay.`, action: "Delete" }))
                    run(() => deleteOccurrence(row.id), "Session deleted");
                }}
              >
                Delete this session
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                if (
                  await askConfirm({
                    title: "Delete workshop",
                    message: `Delete "${w.title}"${recurring ? " and all its sessions" : ""}? Customers will no longer see it.`,
                    action: "Delete",
                  })
                )
                  run(() => deleteWorkshop(w.id), "Workshop deleted");
              }}
            >
              {recurring ? "Delete all sessions" : "Delete"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}

function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function run(fn, success) {
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) return toast.error(res?.error ?? "Something went wrong.");
        toast.success(success);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }
  return { run, pending };
}
