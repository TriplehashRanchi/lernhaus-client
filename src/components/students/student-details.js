"use client";

import { useState, useTransition } from "react";
import { Dialog as DrawerPrimitive } from "@base-ui/react/dialog";
import { CalendarDays, CheckCircle2, ChevronDown, Eye, Mail, Package, Phone, UserMinus, X } from "lucide-react";
import { revokeCourse, revokeOffer, studentDetails } from "@/app/dashboard/students/actions";
import { askConfirm } from "@/components/confirm";
import { useRunner } from "@/components/courses/use-runner";
import { cn } from "@/lib/utils";

const day = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const initials = (name) => String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

// One cell of the contact row: a small icon and label, and the value under it (a link when it has an href).
function Info({ icon: Icon, label, href, grow = false, children }) {
  return (
    <div className={cn("rounded-xl bg-muted/60 px-3.5 py-3", grow ? "min-w-0 flex-1" : "shrink-0")}>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden /> {label}
      </p>
      <p className={cn("mt-1 text-sm font-medium", grow ? "break-all" : "whitespace-nowrap")}>
        {href ? <a href={href} className="break-all hover:text-brand-600 hover:underline">{children}</a> : children}
      </p>
    </div>
  );
}

function CourseRow({ c, onRevoke, busy }) {
  const complete = c.total > 0 && c.n === c.total;
  const badge = complete ? ["Completed", "bg-green-50 text-green-700"] : c.n > 0 ? ["In progress", "bg-brand-50 text-brand-700"] : ["Not started", "bg-slate-100 text-slate-600"];
  return (
    <li className="px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words font-medium">{c.title}</p>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", badge[1])}>
          {complete && <CheckCircle2 className="h-3 w-3" aria-hidden />}
          {badge[0]}
        </span>
        {onRevoke && (
          <button type="button" disabled={busy} onClick={() => onRevoke(c)} aria-label={`Revoke access to ${c.title}`} title="Revoke access to this course" className="-my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50">
            <UserMinus className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <div role="progressbar" aria-label={`Progress in ${c.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.pct} className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={cn("h-full rounded-full", complete ? "bg-green-600" : "bg-primary")} style={{ width: `${c.pct}%` }} />
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>
          {c.n} of {c.total} {c.total === 1 ? "lesson" : "lessons"} · {c.pct}%
        </span>
        <span>Joined {day(c.joined)}</span>
      </p>

    </li>
  );
}

// One offer, closed until the coach opens it: its title and course count, then (opened) the courses with progress and what
// the buyer told us at signup.
function OfferBox({ o, onRevoke, onRevokeOffer, busy }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <div className={cn("flex items-center gap-2 bg-muted/50 px-4 py-3 text-sm", open && "border-b border-border")}>
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex min-w-0 flex-1 items-center gap-2 text-left font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Package className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block break-words">{o.title}</span>
            <span className="block text-xs font-normal text-muted-foreground">
              {o.courses.length} {o.courses.length === 1 ? "course" : "courses"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand-700">
            {open ? "Hide details" : "View details"}
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
          </span>
        </button>
        <button type="button" disabled={busy} onClick={() => onRevokeOffer(o)} className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
          {o.id === "none" ? "Revoke all" : "Revoke offer"}
        </button>
      </div>
      {open && (
        <>
          <ul className="divide-y divide-border">
            {o.courses.map((c) => (
              <CourseRow key={c.id} c={c} onRevoke={o.courses.length > 1 ? onRevoke : null} busy={busy} />
            ))}
          </ul>
          {o.utm && (
            <div className="border-t border-border bg-muted/30 px-4 py-3 text-sm">
              <p className="text-xs text-muted-foreground">Came from (UTM link)</p>
              <p className="mt-0.5 break-all font-medium">{o.utm}</p>
            </div>
          )}
          {o.answers?.length > 0 && (
            <dl className="space-y-2 border-t border-border bg-muted/30 px-4 py-3 text-sm">
              {o.answers.map((a) => (
                <div key={`${a.title}:${a.value}`}>
                  <dt className="text-xs text-muted-foreground">{a.title}</dt>
                  <dd className="break-words font-medium">{a.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </section>
  );
}

function Body({ data, onRevoke, onRevokeOffer, busy }) {
  return (
    <div className="space-y-7">
      <div className="flex gap-2.5">
        <Info icon={Mail} label="Email" grow href={`mailto:${data.email}`}>{data.email}</Info>
        <Info icon={Phone} label="Phone" href={data.phone ? `tel:${data.phone}` : undefined}>{data.phone || "—"}</Info>
        <Info icon={CalendarDays} label="Joined">{day(data.joined)}</Info>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold">Offers ({data.offers.length})</h3>
        <div className="space-y-4">
          {data.offers.map((o) => (
            <OfferBox key={o.id} o={o} onRevoke={onRevoke} onRevokeOffer={onRevokeOffer} busy={busy} />
          ))}
        </div>
      </div>
    </div>
  );
}

// A student's name (or an eye button) on the Students page; clicking it opens a drawer from the right with their contact
// details and their offers, each with the courses it gave and the progress in each. The details are loaded when the
// drawer opens.
export function StudentDetails({ userId, name, icon = false }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [pending, start] = useTransition();
  const { run, pending: revoking } = useRunner();

  const show = () => {
    setOpen(true);
    setData(null);
    start(async () => setData(await studentDetails(userId)));
  };
  const shown = data?.name || name;

  // Takes back every course of one offer, then reloads the drawer like revoke does.
  const revokeAll = async (o) => {
    const many = o.courses.length === 1 ? "its course" : `all ${o.courses.length} of its courses`;
    const ok = await askConfirm({
      title: o.id === "none" ? "Revoke all access" : "Revoke offer",
      message: `${shown} will lose access to ${many}${o.id === "none" ? "" : ` from ${o.title}`}, and their progress and certificates for them will be removed. They keep their account and everything else.`,
      action: o.id === "none" ? "Revoke all" : "Revoke offer",
    });
    if (!ok) return;
    run(() => revokeOffer(userId, o.id), {
      success: o.id === "none" ? "Access revoked" : "Offer revoked",
      onDone: async () => {
        const next = await studentDetails(userId);
        if (next.ok) setData(next);
        else setOpen(false);
      },
    });
  };

  // Takes a course back (and erases the student's progress in it), then reloads the drawer; it closes when nothing is left.
  const revoke = async (c) => {
    const ok = await askConfirm({
      title: "Revoke access",
      message: `${shown} will lose access to ${c.title}, and their progress and certificate for it will be removed. They keep their account and other courses.`,
      action: "Revoke access",
    });
    if (!ok) return;
    run(() => revokeCourse(userId, c.id), {
      success: "Access revoked",
      onDone: async () => {
        const next = await studentDetails(userId);
        if (next.ok) setData(next);
        else setOpen(false);
      },
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={icon ? `View ${name}` : undefined}
        title={icon ? "View details" : undefined}
        className={icon ? "flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50" : "break-words text-left font-semibold hover:text-brand-600 hover:underline"}
      >
        {icon ? <Eye className="h-5 w-5" aria-hidden /> : name}
      </button>
      <DrawerPrimitive.Root open={open} onOpenChange={setOpen}>
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Backdrop className="drawer-backdrop fixed inset-0 z-50 bg-black/40" />
          <DrawerPrimitive.Popup className="drawer-panel fixed inset-y-0 right-0 z-50 flex flex-col bg-background shadow-2xl outline-none" style={{ width: "min(38rem, 100%)" }}>
            <div className="flex items-center gap-4 border-b border-border px-6 py-5">
              <DrawerPrimitive.Close type="button" aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200/60">
                <X className="h-5 w-5" aria-hidden />
              </DrawerPrimitive.Close>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-base font-semibold text-brand-700" aria-hidden>
                {initials(shown)}
              </span>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Student details</p>
                <DrawerPrimitive.Title className="truncate text-2xl font-semibold tracking-tight">{shown}</DrawerPrimitive.Title>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {!data || pending ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : data.error ? (
                <p role="alert" className="text-sm text-red-700">{data.error}</p>
              ) : (
                <Body data={data} onRevoke={revoke} onRevokeOffer={revokeAll} busy={revoking} />
              )}
            </div>
          </DrawerPrimitive.Popup>
        </DrawerPrimitive.Portal>
      </DrawerPrimitive.Root>
    </>
  );
}
