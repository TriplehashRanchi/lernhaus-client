"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "@/components/toast";
import { changeTeamMember, inviteTeamMember, removeTeamMember } from "@/app/dashboard/settings/team-actions";
import { Field, inputClass } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const ALL = "*";

// Admin (every module) or a list of ticked modules. value is ["*"] for Admin.
function ModulePicker({ modules, value, onChange, idPrefix }) {
  const admin = value.includes(ALL);
  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  return (
    <div className="space-y-4">
      <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition", admin ? "border-brand-600 bg-brand-50" : "border-border hover:bg-muted")}>
        <input type="checkbox" className="mt-1 size-4 accent-brand-600" checked={admin} onChange={() => onChange(admin ? [] : [ALL])} />
        <span>
          <span className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden /> Admin
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">Everything you can do, except payout details, withdrawing money and managing the team.</span>
        </span>
      </label>
      {!admin && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Or choose what they can use</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((m) => (
              <label key={m.key} htmlFor={`${idPrefix}-${m.key}`} className="flex cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-sm hover:bg-muted has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input id={`${idPrefix}-${m.key}`} type="checkbox" className="size-4 accent-brand-600" checked={value.includes(m.key)} onChange={() => toggle(m.key)} />
                {m.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

function accessLabel(list, modules) {
  if (list.includes(ALL)) return "Admin";
  return modules.filter((m) => list.includes(m.key)).map((m) => m.label).join(", ");
}

function AddMember({ modules }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState([ALL]);
  const [error, setError] = useState("");

  function submit(e) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const res = await inviteTeamMember({ email, modules: picked });
        if (!res?.ok) return setError(res?.error ?? "Could not add them. Please try again.");
        toast.success(res.emailed ? "Added. We've emailed them a link to sign in." : "Added. Ask them to sign in with that email.");
        setEmail("");
        setPicked([ALL]);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} aria-label="Add a team member" className="space-y-5 p-6">
      <Field label="Their email" htmlFor="team-email" required error={error} hint="They sign in with this email to open your dashboard. It can't be an email that already has its own school.">
        <input id="team-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputClass} autoComplete="off" aria-invalid={Boolean(error)} />
      </Field>
      <ModulePicker modules={modules} value={picked} onChange={setPicked} idPrefix="new" />
      <Button type="submit" disabled={pending || !email.trim() || picked.length === 0} className="h-11 px-5">
        {pending && <Spinner size={16} label="Saving" className="mr-2 text-current" />} Add to team
      </Button>
    </form>
  );
}

function MemberRow({ member, modules }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState(member.modules);
  const [confirming, setConfirming] = useState(false);
  const name = member.name || member.email;

  const run = (fn, done) =>
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) return toast.error(res?.error ?? "Could not save. Please try again.");
        toast.success(done);
        setEditing(false);
        setConfirming(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });

  return (
    <li className="border-b border-border p-6 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span className="truncate">{name}</span>
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", member.joined ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800")}>{member.joined ? "Active" : "Invited"}</span>
          </p>
          {member.name && <p className="truncate text-sm text-muted-foreground">{member.email}</p>}
          <p className="mt-1 text-sm text-slate-700">{accessLabel(member.modules, modules)}</p>
        </div>
        <div className="flex items-center gap-2">
          {!editing && (
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)} disabled={pending}>
              Change access
            </Button>
          )}
          {confirming ? (
            <>
              <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={() => run(() => removeTeamMember(member.id), "Removed from your team")}>
                {pending && <Spinner size={14} label="Removing" className="mr-1.5 text-current" />} Remove {name.split(/[\s@]/)[0]}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
                Keep
              </Button>
            </>
          ) : (
            <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${name}`} onClick={() => setConfirming(true)} disabled={pending} className="text-red-600 hover:bg-red-50 hover:text-red-700">
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {editing && (
        <div className="mt-5 space-y-4">
          <ModulePicker modules={modules} value={picked} onChange={setPicked} idPrefix={member.id} />
          <div className="flex gap-2">
            <Button type="button" disabled={pending || picked.length === 0} onClick={() => run(() => changeTeamMember({ id: member.id, modules: picked }), "Access updated")}>
              {pending && <Spinner size={16} label="Saving" className="mr-2 text-current" />} Save access
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setPicked(member.modules);
              }}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function TeamManager({ members, modules }) {
  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="border-b border-border px-6 py-5">
          <h2 className="text-lg font-semibold">Add someone</h2>
          <p className="mt-1 text-sm text-muted-foreground">They get their own login. Admins can use everything; or tick only the parts they need.</p>
        </div>
        <AddMember modules={modules} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="border-b border-border px-6 py-5">
          <h2 className="text-lg font-semibold">Your team</h2>
          <p className="mt-1 text-sm text-muted-foreground">Removing someone takes effect the next time they open a page.</p>
        </div>
        {members.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No one yet. People you add show up here.</p>
        ) : (
          <ul>
            {members.map((m) => (
              <MemberRow key={m.id} member={m} modules={modules} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
