"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, ExternalLink, Video } from "lucide-react";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { connectZoom, disconnectZoom } from "@/app/dashboard/workshops/actions";
import { cn } from "@/lib/utils";

const input =
  "h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-sm text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// The Zoom scopes the app needs, in Zoom's current (granular) names. Webinar scopes only with a Webinar add-on.
const SCOPES = [
  { group: "Meeting", items: ["meeting:write:meeting:admin", "meeting:read:meeting:admin", "meeting:update:meeting:admin", "meeting:delete:meeting:admin"] },
  { group: "User", items: ["user:read:user:admin"] },
  { group: "Webinar (only with a Zoom Webinar add-on)", items: ["webinar:write:webinar:admin", "webinar:read:webinar:admin", "webinar:update:webinar:admin", "webinar:delete:webinar:admin"] },
];

function ScopeList() {
  return (
    <span className="mt-2 block space-y-2">
      {SCOPES.map((g) => (
        <span key={g.group} className="block">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{g.group}</span>
          <span className="mt-1 flex flex-wrap gap-1.5">
            {g.items.map((s) => (
              <code key={s} className="rounded-md border border-border bg-background px-2 py-0.5 text-[13px] text-slate-800">
                {s}
              </code>
            ))}
          </span>
        </span>
      ))}
      <span className="block text-xs text-muted-foreground">
        Older Zoom apps show the classic names instead: meeting:write:admin, meeting:read:admin, webinar:write:admin, webinar:read:admin and user:read:admin.
      </span>
    </span>
  );
}

// Connect, change or disconnect the creator's Zoom account (a Server-to-Server OAuth app in their Zoom).
export function ZoomConnect({ account }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!account);
  const [v, setV] = useState({ accountId: account?.accountId ?? "", clientId: account?.clientId ?? "", clientSecret: "", hostEmail: account?.hostEmail ?? "" });
  const [errors, setErrors] = useState({});
  const [pending, startTransition] = useTransition();
  const set = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  function save(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await connectZoom(v);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          toast.error(res?.error ?? "Could not connect Zoom.");
          return;
        }
        toast.success(res.email ? `Zoom connected: ${res.email}` : "Zoom connected");
        setEditing(false);
        setV((x) => ({ ...x, clientSecret: "" }));
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  function disconnect() {
    startTransition(async () => {
      if (!(await askConfirm({ title: "Disconnect Zoom", message: "New workshops can't use in-built Zoom until you connect again. Meetings already made keep working.", action: "Disconnect" }))) return;
      const res = await disconnectZoom().catch(() => null);
      if (!res?.ok) return toast.error("Could not disconnect. Please try again.");
      toast.success("Zoom disconnected");
      setEditing(true);
      setV({ accountId: "", clientId: "", clientSecret: "", hostEmail: "" });
      router.refresh();
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      {account && (
        <div className="flex flex-wrap items-center gap-4 border-b border-border p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-50 text-sky-600">
            <Video className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold">
              <CircleCheck className="h-5 w-5 text-green-600" aria-hidden /> Zoom connected
            </p>
            <p className="truncate text-sm text-muted-foreground">
              Host: {account.zoomName ? `${account.zoomName} · ` : ""}
              {account.zoomEmail ?? account.hostEmail ?? "the app owner"}
            </p>
          </div>
          {!editing && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(true)} disabled={pending}>
                Change
              </Button>
              <Button type="button" variant="outline" onClick={disconnect} disabled={pending} className="text-destructive">
                Disconnect
              </Button>
            </div>
          )}
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="space-y-5 p-6">
          <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
            <p className="font-semibold text-slate-900">How to get these details (about 3 minutes)</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Open the{" "}
                <a href="https://marketplace.zoom.us/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
                  Zoom App Marketplace <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>{" "}
                and sign in with your Zoom account.
              </li>
              <li>Choose Develop › Build App › Server-to-Server OAuth App, and give it a name.</li>
              <li>
                Fill in the Information tab, then under Scopes click Add Scopes and add:
                <ScopeList />
              </li>
              <li>Activate the app, then copy the Account ID, Client ID and Client Secret here.</li>
            </ol>
          </div>

          <Field id="z-account" label="Account ID" error={errors.accountId}>
            <input id="z-account" value={v.accountId} onChange={set("accountId")} autoComplete="off" aria-invalid={Boolean(errors.accountId)} className={input} />
          </Field>
          <Field id="z-client" label="Client ID" error={errors.clientId}>
            <input id="z-client" value={v.clientId} onChange={set("clientId")} autoComplete="off" aria-invalid={Boolean(errors.clientId)} className={input} />
          </Field>
          <Field id="z-secret" label="Client Secret" hint={account ? "Leave empty to keep the saved secret." : "Kept encrypted. It is never shown again."} error={errors.clientSecret}>
            <input
              id="z-secret"
              type="password"
              value={v.clientSecret}
              onChange={set("clientSecret")}
              autoComplete="new-password"
              placeholder={account ? "••••••••••••" : ""}
              aria-invalid={Boolean(errors.clientSecret)}
              className={input}
            />
          </Field>
          <Field id="z-host" label="Host email (optional)" hint="The Zoom user who hosts your workshops. Leave empty to use the account owner." error={errors.hostEmail}>
            <input id="z-host" type="email" value={v.hostEmail} onChange={set("hostEmail")} aria-invalid={Boolean(errors.hostEmail)} className={input} />
          </Field>

          <div className={cn("flex gap-3", account && "pt-1")}>
            <Button type="submit" size="lg" disabled={pending} className="h-11 min-w-36">
              {pending ? "Checking with Zoom…" : account ? "Save" : "Connect Zoom"}
            </Button>
            {account && (
              <Button type="button" size="lg" variant="outline" className="h-11" disabled={pending} onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
