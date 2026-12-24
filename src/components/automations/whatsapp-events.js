"use client";

import { useState } from "react";
import Link from "next/link";
import { SquarePen } from "lucide-react";
import { chooseTemplate, toggleWhatsapp } from "@/app/dashboard/automations/whatsapp-actions";
import { useRunner } from "@/components/courses/use-runner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { blanksIn, DETAIL_LABELS, IMPORTED_KIND, WHATSAPP_EVENTS } from "@/lib/whatsapp-meta";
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

const divider = "relative px-4 py-5 text-center font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";
const square =
  "inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50";

// "Choose Your Template": the approved templates written for one event.
function ChooseDialog({ event, templates, onClose }) {
  const { run, pending } = useRunner();
  const title = WHATSAPP_EVENTS[event.kind].title;
  const [chosen, setChosen] = useState(event.templateId ?? templates[0]?.id ?? null);
  const [map, setMap] = useState(event.variableMap ?? {});
  const picked = templates.find((t) => t.id === chosen);
  // A template made in WhatsApp Manager: each of its blanks needs a detail.
  const blanks = picked?.kind === IMPORTED_KIND ? blanksIn(picked.body) : [];
  const missing = blanks.some((b) => !map[b]);
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-xl flex-col gap-0 overflow-hidden p-0 ring-0 sm:max-w-xl">
        <DialogTitle className="shrink-0 px-14 pb-2 pt-7 text-center text-2xl font-semibold">Choose Your Template</DialogTitle>
        <div className="shrink-0 px-8 pb-4 pt-3">
          <p className="text-xl font-semibold">Select Template</p>
          <DialogDescription className="mt-1.5 text-base">
            Selected template will be used for <span className="uppercase">{title}</span>
          </DialogDescription>
        </div>
        {templates.length === 0 ? (
          <div className="mx-6 mb-6 rounded-xl bg-surface px-4 py-8 text-center">
            <p className="font-semibold">No approved template for this event yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Create one for &quot;{title}&quot; and wait for WhatsApp to approve it.</p>
            <Link href={`/dashboard/automations/whatsapp/templates/new?for=${event.kind}`} className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-white hover:opacity-90">
              Create new template
            </Link>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto">
            <ul role="radiogroup" aria-label="Templates" className="space-y-2.5 px-6 pb-5">
              {templates.map((t) => {
                const on = chosen === t.id;
                return (
                  <li key={t.id}>
                    <label className={cn("flex cursor-pointer items-center gap-4 rounded-lg border px-6 py-4 has-focus-visible:ring-3 has-focus-visible:ring-ring/50", on ? "border-primary" : "border-border hover:bg-muted")}>
                      <span className="min-w-0 flex-1 break-words text-base font-medium">
                        {t.name}
                        {t.kind === IMPORTED_KIND && <span className="ml-2 text-xs font-normal text-muted-foreground">Made in WhatsApp Manager</span>}
                      </span>
                      <input type="radio" name="template" checked={on} onChange={() => setChosen(t.id)} className="h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
                    </label>
                  </li>
                );
              })}
            </ul>
            {blanks.length > 0 && (
              <div className="mx-6 space-y-3 border-t border-border py-5">
                <p className="text-base font-semibold">What fills each blank?</p>
                <p className="max-h-32 overflow-y-auto whitespace-pre-line rounded-lg bg-surface px-3 py-2 text-sm leading-snug text-slate-700">{picked.body.replace(/\n{2,}/g, "\n")}</p>
                {blanks.map((b) => (
                  <label key={b} className="flex items-center gap-3 text-sm">
                    <span className="w-28 shrink-0 break-all font-mono font-semibold">{"{{" + b + "}}"}</span>
                    <select value={map[b] ?? ""} onChange={(e) => setMap({ ...map, [b]: e.target.value })} className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3">
                      <option value="">Choose…</option>
                      {WHATSAPP_EVENTS[event.kind].variables.map((v) => (
                        <option key={v} value={v}>
                          {DETAIL_LABELS[v] ?? v}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
            </div>
            <div className="mx-6 shrink-0 border-t border-border py-4">
              <Button type="button" disabled={pending || !chosen || missing} onClick={() => run(() => chooseTemplate(event.kind, chosen, blanks.length ? map : undefined), { success: "Template saved", onDone: onClose })} className="h-11 min-w-24 px-7 text-base">
                {pending ? "Saving…" : "Save"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Every event with its switch, and the template it sends.
//   events: [{ kind, templateId, variableMap, enabled, sent }]
//   templates: the school's templates, [{ id, kind, name, status, body }]
export function WhatsappEvents({ events, templates }) {
  const { run, pending } = useRunner();
  const [editing, setEditing] = useState(null);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <h2 className="px-6 pb-4 pt-6 text-2xl font-semibold tracking-tight">Events Personalisation</h2>
      <div className="overflow-x-auto border-t border-border">
        <table className="stack-table w-full min-w-[40rem] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-base">
              <th scope="col" className="px-6 py-5 font-semibold">
                Template Type
              </th>
              <th scope="col" className={cn(divider, "w-28")}>
                Sent
              </th>
              <th scope="col" className={cn(divider, "w-32")}>
                Enabled
              </th>
              <th scope="col" className={cn(divider, "w-32")}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => {
              const meta = WHATSAPP_EVENTS[e.kind];
              const template = templates.find((t) => t.id === e.templateId);
              return (
                <tr key={e.kind} className="border-b border-border last:border-0">
                  <td className="px-6 py-5">
                    <p className="text-lg font-semibold leading-snug">{meta.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{meta.when}</p>
                    <p className="mt-1.5 text-sm">
                      {template ? (
                        <>
                          <span className="text-muted-foreground">Template:</span> <span className="break-all font-medium">{template.name}</span>
                        </>
                      ) : (
                        <span className="text-amber-700">No template chosen</span>
                      )}
                    </p>
                  </td>
                  <td data-label="Sent" className="px-4 py-5 text-center text-base font-semibold">
                    {e.sent}
                  </td>
                  <td data-label="Enabled" className="px-4 py-5 text-center">
                    <Switch
                      on={e.enabled}
                      disabled={pending}
                      label={`${meta.title}: ${e.enabled ? "on" : "off"}`}
                      onClick={() => run(() => toggleWhatsapp(e.kind, !e.enabled), { success: e.enabled ? `${meta.title} turned off` : `${meta.title} turned on` })}
                    />
                  </td>
                  <td data-label="Actions" className="px-4 py-5 text-center">
                    <button type="button" onClick={() => setEditing(e)} aria-label={`Choose the template for ${meta.title}`} title="Choose template" className={square}>
                      <SquarePen className="h-5 w-5" aria-hidden />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && <ChooseDialog event={editing} templates={templates.filter((t) => (t.kind === editing.kind || t.kind === IMPORTED_KIND) && t.status === "APPROVED")} onClose={() => setEditing(null)} />}
    </section>
  );
}
