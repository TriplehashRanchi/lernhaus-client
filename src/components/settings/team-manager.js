"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "@/components/toast";
import { changeTeamMember, inviteTeamMember, removeTeamMember } from "@/app/dashboard/settings/team-actions";
import { Field, inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { th } from "@/components/affiliates/shared";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const ALL = "*";

// An on/off switch. The whole row around it is its label, so clicking anywhere on the row flips it.
function Switch({ id, checked, onChange }) {
  return (
    <span className="relative inline-flex shrink-0">
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        aria-hidden
        className="h-6 w-11 rounded-full bg-slate-300 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
      />
    </span>
  );
}

// Admin (every module) or a list of switched-on modules. value is ["*"] for Admin.
function ModulePicker({ modules, value, onChange, idPrefix, ownLeads = false, onOwnLeads }) {
  const admin = value.includes(ALL);
  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  return (
    <div className="space-y-4">
      <label className={cn("flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 transition", admin ? "border-brand-600 bg-brand-50" : "border-border hover:bg-muted")}>
        <span>
          <span className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden /> Admin
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">Everything you can do, except payout details, withdrawing money and managing the team.</span>
        </span>
        <Switch checked={admin} onChange={() => onChange(admin ? [] : [ALL])} />
      </label>
      {!admin && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Or choose what they can use</legend>
          <div className="grid gap-x-8 sm:grid-cols-2">
            {modules.map((m) => (
              <label key={m.key} htmlFor={`${idPrefix}-${m.key}`} className="flex cursor-pointer items-center justify-between gap-3 border-b border-border py-3 text-sm font-medium">
                {m.label}
                <Switch id={`${idPrefix}-${m.key}`} checked={value.includes(m.key)} onChange={() => toggle(m.key)} />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!admin && value.includes("leads") && (
        <label htmlFor={`${idPrefix}-own-leads`} className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border p-4 hover:bg-muted">
          <span>
            <span className="block font-semibold">Sees only their own leads</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">For a telecaller: they work on the leads you give them, and cannot assign, delete or export leads.</span>
          </span>
          <Switch id={`${idPrefix}-own-leads`} checked={ownLeads} onChange={() => onOwnLeads(!ownLeads)} />
        </label>
      )}
    </div>
  );
}

const popup = { maxWidth: "min(37rem, calc(100% - 2rem))", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" };

// A window in the same style as the rest of the dashboard.
function Popup({ open, onClose, title, description, children }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] gap-5 overflow-y-auto p-8 ring-0" style={popup}>
        <div>
          <DialogTitle className="pr-8 text-xl font-semibold">{title}</DialogTitle>
          <DialogDescription className="mt-1">{description}</DialogDescription>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

// The form inside the "Add member" window. It is unmounted on close, so it always opens empty.
function AddMember({ modules, onDone }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [picked, setPicked] = useState([ALL]);
  const [ownLeads, setOwnLeads] = useState(false);
  const [error, setError] = useState("");

  function submit(e) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const res = await inviteTeamMember({ email, name, modules: picked, ownLeadsOnly: ownLeads });
        if (!res?.ok) return setError(res?.error ?? "Could not add them. Please try again.");
        toast.success(res.emailed ? "Added. We've emailed them a link to sign in." : "Added. Ask them to sign in with that email.");
        onDone();
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} aria-label="Add a team member" className="space-y-5">
      <Field label="Name" htmlFor="team-name">
        <input id="team-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Full name" className={inputClass} autoComplete="off" />
      </Field>
      <Field label="Their email" htmlFor="team-email" required error={error} hint="They sign in with this email to open your dashboard. It can't be an email that already has its own school.">
        <input id="team-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputClass} autoComplete="off" aria-invalid={Boolean(error)} />
      </Field>
      <ModulePicker modules={modules} value={picked} onChange={setPicked} idPrefix="new" ownLeads={ownLeads} onOwnLeads={setOwnLeads} />
      <Button type="submit" disabled={pending || !email.trim() || picked.length === 0} className="h-11 w-full text-base font-semibold">
        {pending && <Spinner size={16} label="Saving" className="mr-2 text-current" />} Add to team
      </Button>
    </form>
  );
}

function AccessTags({ list, modules, ownLeads }) {
  if (list.includes(ALL)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Admin
      </span>
    );
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {modules.filter((m) => list.includes(m.key)).map((m) => (
        <span key={m.key} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-slate-700">
          {m.label}
          {m.key === "leads" && ownLeads ? " (own only)" : ""}
        </span>
      ))}
    </span>
  );
}

function MemberRow({ member, modules }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState(null); // "access" | "remove" | null
  const [picked, setPicked] = useState(member.modules);
  const [ownLeads, setOwnLeads] = useState(Boolean(member.ownLeadsOnly));
  const name = member.name || member.email;

  const run = (fn, done) =>
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) return toast.error(res?.error ?? "Could not save. Please try again.");
        toast.success(done);
        setDialog(null);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });

  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-6 py-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-base font-semibold uppercase text-brand-700">
            {name[0]}
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{name}</p>
            {member.name && <p className="truncate text-muted-foreground">{member.email}</p>}
          </div>
        </div>
      </td>
      <td data-label="Status" className="px-4 py-4">
        <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", member.joined ? "bg-green-600 text-white" : "bg-amber-100 text-amber-800")}>
          {member.joined ? "Active" : "Invited"}
        </span>
      </td>
      <td data-label="Access" className="px-4 py-4">
        <AccessTags list={member.modules} modules={modules} ownLeads={member.ownLeadsOnly} />
      </td>
      <td className="px-4 py-4">
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-9 px-3"
            onClick={() => {
              setPicked(member.modules);
              setOwnLeads(Boolean(member.ownLeadsOnly));
              setDialog("access");
            }}
          >
            Change access
          </Button>
          <Button type="button" variant="ghost" aria-label={`Remove ${name}`} onClick={() => setDialog("remove")} className="h-9 w-9 text-red-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <Popup open={dialog === "access"} onClose={() => setDialog(null)} title="Change access" description={name}>
          <ModulePicker modules={modules} value={picked} onChange={setPicked} idPrefix={member.id} ownLeads={ownLeads} onOwnLeads={setOwnLeads} />
          <Button type="button" className="h-11 w-full text-base font-semibold" disabled={pending || picked.length === 0} onClick={() => run(() => changeTeamMember({ id: member.id, modules: picked, ownLeadsOnly: ownLeads }), "Access updated")}>
            {pending && <Spinner size={16} label="Saving" className="mr-2 text-current" />} Save access
          </Button>
        </Popup>

        <Popup open={dialog === "remove"} onClose={() => setDialog(null)} title="Remove from your team?" description={`${name} loses access the next time they open a page.`}>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setDialog(null)} disabled={pending}>
              Keep
            </Button>
            <Button type="button" variant="destructive" className="h-10 px-4" disabled={pending} onClick={() => run(() => removeTeamMember(member.id), "Removed from your team")}>
              {pending && <Spinner size={14} label="Removing" className="mr-1.5 text-current" />} Remove
            </Button>
          </div>
        </Popup>
      </td>
    </tr>
  );
}

export function TeamManager({ members, modules }) {
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = members.filter((m) => `${m.name ?? ""} ${m.email}`.toLowerCase().includes(needle));

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold">Add someone to your team</h2>
          <p className="text-sm text-muted-foreground">They get their own login. Make them an Admin, or tick only the parts they need.</p>
        </div>
        <Button type="button" className="h-11 gap-2 px-5 text-base font-semibold" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Add member
        </Button>
        <Popup open={adding} onClose={() => setAdding(false)} title="Add a team member" description="They get their own login to your dashboard.">
          {adding && <AddMember modules={modules} onDone={() => setAdding(false)} />}
        </Popup>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="px-6 pb-4 pt-6">
          <h2 className="text-2xl font-semibold tracking-tight">Members</h2>
          <p className="mt-1 text-sm text-muted-foreground">Removing someone takes effect the next time they open a page.</p>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email"
              aria-label="Search team members"
              className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring"
            />
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
            {members.length === 0 ? "No one yet. People you add show up here." : "No member matches your search."}
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-border">
            <table className="stack-table w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-4 font-semibold">Member</th>
                  <th scope="col" className={cn(th, "w-32")}>Status</th>
                  <th scope="col" className={th}>Access</th>
                  <th scope="col" className={cn(th, "w-52 text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <MemberRow key={m.id} member={m} modules={modules} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
