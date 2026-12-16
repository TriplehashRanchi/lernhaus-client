"use client";

import { createContext, useContext, useState } from "react";
import { Check, ChevronDown, Shuffle, Tag, Trash2, UserCheck, UserPlus, X } from "lucide-react";
import { addTags, assignSelected, removeSelected, removeTag, setStatusOfSelected } from "@/app/dashboard/leads/actions";
import { useRunner } from "@/components/courses/use-runner";
import { askConfirm } from "@/components/confirm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TagInput } from "@/components/leads/lead-tags";
import { LEAD_STATUSES, tagColor } from "@/lib/lead-meta";
import { cn } from "@/lib/utils";

const btn = "inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3.5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";
const Selection = createContext(null);

// Wraps the leads table: which rows are ticked, and the bar of things to do with them. `filters` is what the page is
// filtered by, so "select all N matching" can cover leads on other pages. `people` are who leads can be given to.
export function LeadSelection({ pageIds, matching, filters, people, canAssign, canDelete, allTags = [], children }) {
  const [picked, setPicked] = useState(() => new Set());
  const [all, setAll] = useState(false);
  const toggle = (id) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
    setAll(false);
  };
  const everyOnPage = pageIds.length > 0 && pageIds.every((id) => picked.has(id));
  const togglePage = () => {
    setAll(false);
    setPicked(everyOnPage ? new Set() : new Set(pageIds));
  };
  const clear = () => (setPicked(new Set()), setAll(false));
  const value = { picked, toggle, everyOnPage, togglePage, all, setAll, clear, pageIds, matching, filters, people, canAssign, canDelete, allTags };
  return <Selection.Provider value={value}>{children}</Selection.Provider>;
}

export function RowCheck({ id, label }) {
  const s = useContext(Selection);
  return <input type="checkbox" checked={s.picked.has(id)} onChange={() => s.toggle(id)} aria-label={`Select ${label}`} className="h-4 w-4 cursor-pointer accent-brand-600" />;
}

export function HeaderCheck() {
  const s = useContext(Selection);
  return <input type="checkbox" checked={s.everyOnPage} onChange={s.togglePage} aria-label="Select all leads on this page" className="h-4 w-4 cursor-pointer accent-brand-600" />;
}

export function BulkBar() {
  const s = useContext(Selection);
  const { run, pending } = useRunner();
  const [sharing, setSharing] = useState(false);
  const [chosen, setChosen] = useState(() => new Set());
  const [tagging, setTagging] = useState(false);
  const count = s.all ? s.matching : s.picked.size;
  if (!count) return null;
  const selection = s.all ? { filters: s.filters } : { ids: [...s.picked] };
  const after = () => s.clear();
  const assign = (to, success) => run(() => assignSelected(selection, { to }), { success, onDone: after });

  return (
    <div role="region" aria-label="Selected leads" className="flex flex-wrap items-center gap-3 border-y border-brand-600/20 bg-brand-50 px-4 py-3 sm:px-6">
      <span className="text-sm font-semibold text-brand-700">{count} selected</span>
      {!s.all && s.everyOnPage && s.matching > s.pageIds.length && (
        <button type="button" onClick={() => s.setAll(true)} className="text-sm font-medium text-brand-700 underline underline-offset-2">
          Select all {s.matching} matching leads
        </button>
      )}

      {s.canAssign && (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger disabled={pending} className={btn}>
              <UserCheck className="h-4 w-4" aria-hidden /> Assign to <ChevronDown className="h-4 w-4 opacity-70" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60 p-1.5">
              {s.people.map((p) => (
                <DropdownMenuItem key={p.id} className="gap-2 rounded-lg px-2.5 py-2 text-sm font-medium" onClick={() => assign(p.id, `Assigned to ${p.name}`)}>
                  <span className="truncate">{p.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{p.role}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="rounded-lg px-2.5 py-2 text-sm font-medium" onClick={() => assign(null, "Taken back")}>
                Unassign
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {s.people.length > 1 && (
            <button type="button" disabled={pending} onClick={() => (setChosen(new Set()), setSharing(true))} className={btn}>
              <Shuffle className="h-4 w-4" aria-hidden /> Share evenly
            </button>
          )}
        </>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger disabled={pending} className={btn}>
          Change status <ChevronDown className="h-4 w-4 opacity-70" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52 p-1.5">
          {LEAD_STATUSES.map((st) => (
            <DropdownMenuItem key={st.key} className="gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium" onClick={() => run(() => setStatusOfSelected(selection, st.key), { success: "Status saved", onDone: after })}>
              <span aria-hidden className={cn("h-2.5 w-2.5 rounded-full", st.dot)} />
              {st.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <button type="button" disabled={pending} onClick={() => setTagging(true)} className={btn}>
        <Tag className="h-4 w-4" aria-hidden /> Tags
      </button>

      {s.canDelete && (
        <button
          type="button"
          disabled={pending}
          className={cn(btn, "text-destructive")}
          onClick={async () => {
            if (await askConfirm({ title: "Delete leads", message: `Are you sure you want to delete ${count} ${count === 1 ? "lead" : "leads"}? This cannot be undone.` })) run(() => removeSelected(selection), { success: "Leads deleted", onDone: after });
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Delete
        </button>
      )}

      <button type="button" onClick={s.clear} className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:underline">
        <X className="h-4 w-4" aria-hidden /> Clear
      </button>

      <Dialog open={tagging} onOpenChange={setTagging}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tag {count} {count === 1 ? "lead" : "leads"}</DialogTitle>
            <DialogDescription>Type a tag to put on {count === 1 ? "this lead" : "all of them"}. Separate several with commas.</DialogDescription>
          </DialogHeader>
          <TagInput allTags={s.allTags} pending={pending} label="Add tag" onAdd={(list, reset) => run(() => addTags(selection, list), { success: "Tags added", onDone: () => (reset(), setTagging(false), after()) })} />
          {s.allTags.length > 0 && (
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Or take a tag off these leads</p>
              <div className="flex flex-wrap gap-2">
                {s.allTags.map((t) => (
                  <button
                    key={t.tag}
                    type="button"
                    disabled={pending}
                    aria-label={`Remove tag ${t.tag} from the selected leads`}
                    onClick={() => run(() => removeTag(selection, t.tag), { success: "Tag removed", onDone: () => (setTagging(false), after()) })}
                    className={cn("inline-flex items-center gap-1.5 rounded-full py-1 pl-3 pr-2 text-[13px] font-semibold disabled:opacity-50", tagColor(t.tag))}
                  >
                    <span className="truncate">{t.tag}</span>
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={sharing} onOpenChange={setSharing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share {count} leads evenly</DialogTitle>
            <DialogDescription>Pick two or more people. The leads are given out in turn, so each gets about the same number.</DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-border rounded-xl border border-border">
            {s.people.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={chosen.has(p.id)}
                  onChange={() =>
                    setChosen((now) => {
                      const next = new Set(now);
                      if (next.has(p.id)) next.delete(p.id);
                      else next.add(p.id);
                      return next;
                    })
                  }
                  className="h-4 w-4 accent-brand-600"
                />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{p.role}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={pending || chosen.size < 2}
            onClick={() => run(() => assignSelected(selection, { evenly: [...chosen] }), { success: "Leads shared", onDone: () => (setSharing(false), after()) })}
            className="h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            Share among {chosen.size || "…"} {chosen.size === 1 ? "person" : "people"}
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

// A round badge with a person's initials.
function Avatar({ name, size = "h-6 w-6 text-[10px]" }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700", size)}>
      {initials(name)}
    </span>
  );
}

// The person a lead is given to. The owner and admins pick from a list; everyone else just sees the name.
export function AssignSelect({ id, assignedId, people, canAssign, label }) {
  const { run, pending } = useRunner();
  const now = people.find((p) => p.id === assignedId);
  const name = now?.name ?? (assignedId ? "Former member" : "");
  if (!canAssign) {
    return name ? (
      <span className="inline-flex items-center gap-2 text-sm font-medium">
        <Avatar name={name} /> <span className="truncate">{name}</span>
      </span>
    ) : (
      <span className="text-sm text-muted-foreground">Unassigned</span>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Assigned to ${name || "nobody"}: change for ${label}`}
        disabled={pending}
        className={cn(
          "inline-flex h-10 min-w-36 max-w-48 items-center justify-between gap-2 rounded-full pl-2 pr-2.5 text-[13px] font-semibold outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
          name ? "bg-slate-100 text-slate-900 hover:bg-slate-200/70" : "border border-dashed border-slate-300 bg-background text-slate-600 hover:bg-muted"
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {name ? <Avatar name={name} size="h-7 w-7 text-[11px]" /> : <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserPlus className="h-4 w-4" /></span>}
          <span className="truncate">{name || "Assign"}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-70" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 p-1.5">
        <p className="px-2.5 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assign to</p>
        {people.map((p) => (
          <DropdownMenuItem key={p.id} className={cn("gap-3 rounded-lg px-2.5 py-2", p.id === assignedId && "bg-muted")} onClick={() => p.id !== assignedId && run(() => assignSelected({ ids: [id] }, { to: p.id }), { success: `Assigned to ${p.name}` })}>
            <Avatar name={p.name} size="h-8 w-8 text-xs" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{p.name}</span>
              <span className="block text-xs text-muted-foreground">{p.role}</span>
            </span>
            {p.id === assignedId && <Check className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />}
          </DropdownMenuItem>
        ))}
        {assignedId && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700" onClick={() => run(() => assignSelected({ ids: [id] }, { to: null }), { success: "Unassigned" })}>
              <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <X className="h-4 w-4" />
              </span>
              Unassign
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
