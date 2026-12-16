import Link from "next/link";
import { Contact, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { assignees, leadAccess, leadKey, leadViewCounts, leadWhere, schoolTags, studentCourses } from "@/lib/leads";
import { LEAD_STATUSES, LEAD_VIEWS } from "@/lib/lead-meta";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/dates";
import { siteUrl } from "@/lib/site-url";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/dashboard/pager";
import { ImportLeads } from "@/components/leads/import-leads";
import { signedDownloadUrl } from "@/lib/r2";
import { LeadFilterForm } from "@/components/leads/lead-filters";
import { TagPills } from "@/components/leads/lead-tags";
import { ConnectLeads, ExportLeads, LeadDetails, LeadRowActions, StatusSelect } from "@/components/leads/lead-controls";
import { AssignSelect, BulkBar, HeaderCheck, LeadSelection, RowCheck } from "@/components/leads/lead-selection";

export const metadata = { title: "Leads" };

const PAGE_SIZE = 25;
const one = (v) => (typeof v === "string" ? v : "");
const head = "whitespace-nowrap px-3 py-4 font-semibold";
// The Actions column stays in view while the table scrolls sideways.
// (A fade drawn on its left edge: a box-shadow on a table cell is not painted reliably.)
const stuck = "md:sticky md:right-0 md:bg-background md:before:pointer-events-none md:before:absolute md:before:inset-y-0 md:before:-left-4 md:before:w-4 md:before:bg-gradient-to-r md:before:from-transparent md:before:to-slate-900/[0.06]";
const fieldLabel = "grid gap-1.5 text-xs font-medium text-muted-foreground";
const field = "h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50";

export default async function LeadsPage({ searchParams }) {
  const { creator, user, member } = await requireModule("leads", "/dashboard/leads");
  const { me, only, canAssign, canManage, canDelete } = leadAccess({ user, member });
  const sp = await searchParams;
  const view = LEAD_VIEWS.some((v) => v.key && v.key === one(sp.view)) ? one(sp.view) : "";
  const filters = { q: one(sp.q).trim().slice(0, 100), status: one(sp.status), tag: one(sp.tag).slice(0, 60), from: one(sp.from).slice(0, 10), to: one(sp.to).slice(0, 10), view, assignee: only ? "" : one(sp.assignee) };
  const where = leadWhere(creator.id, { ...filters, me, only });
  const people = await assignees(creator.id);
  const allTags = await schoolTags(creator.id, only);

  const [total, matching, counts] = await Promise.all([
    db.lead.count({ where: { creatorId: creator.id, ...(only ? { assignedUserId: only } : {}) } }),
    db.lead.count({ where }),
    leadViewCounts(creator.id, { me, only }),
  ]);
  const pages = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const page = Math.min(Math.max(1, parseInt(one(sp.page), 10) || 1), pages);
  const leads = await db.lead.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const students = await studentCourses(creator.id, leads.map((l) => l.email));
  const callRows = leads.length ? await db.leadCall.findMany({ where: { leadId: { in: leads.map((l) => l.id) } }, orderBy: { calledAt: "desc" }, take: 500 }) : [];
  const callsOf = new Map();
  for (const c of callRows) {
    callsOf.set(c.leadId, [
      ...(callsOf.get(c.leadId) ?? []),
      { id: c.id, outcome: c.outcome, note: c.note, durationSec: c.durationSec, byName: c.byName, when: formatDateTime(c.calledAt), followUp: c.followUpAt ? formatDateTime(c.followUpAt) : null },
    ]);
  }
  const fileRows = leads.length ? await db.leadFile.findMany({ where: { leadId: { in: leads.map((l) => l.id) } }, orderBy: { createdAt: "desc" }, take: 1000 }) : [];
  const filesOf = new Map();
  for (const f of fileRows) {
    const url = await signedDownloadUrl(f.path).catch(() => null);
    filesOf.set(f.leadId, [...(filesOf.get(f.leadId) ?? []), { id: f.id, name: f.name, size: f.size, mime: f.mime, byName: f.byName, when: formatDateTime(f.createdAt), url }]);
  }
  const history = leads.length ? await db.leadAssignment.findMany({ where: { leadId: { in: leads.map((l) => l.id) } }, orderBy: { createdAt: "desc" }, take: 300 }) : [];
  const assignmentsOf = new Map();
  for (const a of history) {
    const list = assignmentsOf.get(a.leadId) ?? [];
    if (list.length < 5) list.push({ id: a.id, toName: a.toName, byName: a.byName, when: formatDateTime(a.createdAt) });
    assignmentsOf.set(a.leadId, list);
  }
  const now = new Date();
  const url = creator.isDemo || !canManage ? "" : `${siteUrl()}/api/webhooks/leads/${await leadKey(creator.id)}`;

  const href = (n, patch = {}) => {
    const params = new URLSearchParams(Object.entries({ ...filters, ...patch, page: n > 1 ? String(n) : "" }).filter(([, v]) => v));
    return `/dashboard/leads${params.size ? `?${params}` : ""}`;
  };
  const numbers = { mine: counts.mine, today: counts.today, overdue: counts.overdue, new: counts.new };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
        <div className="flex gap-2">
          {canAssign && !creator.isDemo && <ImportLeads />}
          {total > 0 && canManage && <ExportLeads filters={filters} />}
          {url && <ConnectLeads url={url} />}
        </div>
      </div>

      {total === 0 ? (
        <EmptyState
          icon={Contact}
          title="No leads yet"
          description={url ? "Press Connect to get your webhook address. Leads sent to it from your website or forms appear here." : "The demo school cannot receive leads."}
        />
      ) : (
        <section aria-label="Leads" className="overflow-hidden rounded-2xl border border-border bg-background">
          <nav aria-label="Lead lists" className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-border px-4 pt-3 sm:px-6">
            {LEAD_VIEWS.map((v) => {
              const on = v.key === view;
              const n = numbers[v.key];
              return (
                <Link
                  key={v.key || "all"}
                  href={href(1, { view: v.key })}
                  aria-current={on ? "page" : undefined}
                  className={cn("-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-3 text-base font-medium transition", on ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-foreground")}
                >
                  {v.label}
                  {n > 0 && <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", v.key === "overdue" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700")}>{n}</span>}
                </Link>
              );
            })}
          </nav>
          <LeadFilterForm key={JSON.stringify(filters)} className="group space-y-3 p-4 aria-busy:opacity-60">
            {view && <input type="hidden" name="view" value={view} />}
            <div className="flex flex-wrap items-center gap-3">
              <label className="relative min-w-56 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" aria-hidden />
                <input type="search" name="q" defaultValue={filters.q} placeholder="Search by name, email or phone" aria-label="Search leads" className={`${field} w-full pl-10`} />
              </label>
              <button type="submit" className="h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground">
                Filter
              </button>
              {Object.entries(filters).some(([k, v]) => k !== "view" && v) && (
                <Link href={href(1, { q: "", status: "", tag: "", from: "", to: "", assignee: "" })} className="inline-flex h-11 items-center px-2 text-sm font-medium text-brand-600 hover:underline">
                  Clear
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <label className={fieldLabel}>
                Status
                <select name="status" defaultValue={filters.status} className={`${field} w-full text-foreground`}>
                  <option value="">All statuses</option>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              {allTags.length > 0 && (
                <label className={fieldLabel}>
                  Tag
                  <select name="tag" defaultValue={filters.tag} className={`${field} w-full text-foreground`}>
                    <option value="">All tags</option>
                    {allTags.map((t) => (
                      <option key={t.tag} value={t.tag}>
                        {t.tag} ({t.count})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!only && (
                <label className={fieldLabel}>
                  Assigned to
                  <select name="assignee" defaultValue={filters.assignee} className={`${field} w-full text-foreground`}>
                    <option value="">Everyone</option>
                    <option value="none">Unassigned</option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className={fieldLabel}>
                From
                <input type="date" name="from" defaultValue={filters.from} className={`${field} w-full text-foreground`} />
              </label>
              <label className={fieldLabel}>
                To
                <input type="date" name="to" defaultValue={filters.to} className={`${field} w-full text-foreground`} />
              </label>
            </div>
          </LeadFilterForm>

          {leads.length === 0 ? (
            <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
              No leads match your filters.{" "}
              <Link href={href(1, { q: "", status: "", tag: "", from: "", to: "", assignee: "", view: "" })} className="font-medium text-brand-600 hover:underline">
                Clear filters
              </Link>
            </p>
          ) : (
            <LeadSelection key={leads.map((l) => l.id).join(",")} pageIds={leads.map((l) => l.id)} matching={matching} filters={filters} people={people} canAssign={canAssign} canDelete={canDelete} allTags={allTags}>
            <BulkBar />
            <div className="overflow-x-auto border-t border-border">
              <table className="stack-table w-full min-w-[1400px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="w-10 py-4 pl-6 pr-0"><HeaderCheck /></th>
                    <th scope="col" className="px-3 py-4 font-semibold">Name</th>
                    <th scope="col" className={head}>Email</th>
                    <th scope="col" className={head}>Phone</th>
                    <th scope="col" className={head}>Received</th>
                    {!only && <th scope="col" className={head}>Assigned to</th>}
                    <th scope="col" className={head}>Tags</th>
                    <th scope="col" className={head}>Status</th>
                    <th scope="col" className={head}>Follow-up</th>
                    <th scope="col" className={`${head} ${stuck} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => {
                    const title = l.name || l.email || l.phone;
                    const courses = students.get(l.email);
                    const calls = callsOf.get(l.id) ?? [];
                    const followUp = l.nextFollowUpAt ? { label: formatDateTime(l.nextFollowUpAt), overdue: l.nextFollowUpAt < now } : null;
                    const rows = [
                      ["Email", l.email],
                      ["Phone", l.phone],
                      ["Interested in", l.interest],
                      ["Source", l.source],
                      ["Message", l.message],
                      ["Received", formatDateTime(l.createdAt)],
                      ...Object.entries(l.extra ?? {}),
                    ].filter(([, v]) => v);
                    return (
                      <tr key={l.id} className="border-b border-border align-top last:border-0">
                        <td className="w-10 py-4 pl-6 pr-0">
                          <RowCheck id={l.id} label={title} />
                        </td>
                        <td className="max-w-xs px-3 py-4">
                          <LeadDetails id={l.id} title={title} status={l.status} rows={rows} notes={l.notes} courses={courses} phone={l.phone} calls={calls} followUp={followUp} people={people} assignedId={l.assignedUserId} canAssign={canAssign} assignments={assignmentsOf.get(l.id) ?? []} files={filesOf.get(l.id) ?? []} tags={l.tags} allTags={allTags} showAssign={!only} />
                          {courses && <span title={courses.join(", ")} className="mt-1 block w-fit rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap text-brand-700">Existing student</span>}
                        </td>
                        <td data-label="Email" className="px-3 py-4">
                          {l.email && <a href={`mailto:${l.email}`} title={l.email} className="block max-w-[12rem] truncate hover:underline">{l.email}</a>}
                          {!l.email && "—"}
                        </td>
                        <td data-label="Phone" className="whitespace-nowrap px-3 py-4">
                          {l.phone ? <a href={`tel:${l.phone}`} className="hover:underline">{l.phone}</a> : "—"}
                        </td>
                        <td data-label="Received" className="whitespace-nowrap px-3 py-4">
                          {formatDateTime(l.createdAt).split(" · ")[0]}
                          <span className="block text-xs text-muted-foreground">{formatDateTime(l.createdAt).split(" · ")[1]}</span>
                        </td>
                        {!only && (
                          <td data-label="Assigned to" className="px-3 py-4">
                            <AssignSelect id={l.id} assignedId={l.assignedUserId} people={people} canAssign={canAssign} label={title} />
                          </td>
                        )}
                        <td data-label="Tags" className="px-3 py-4">
                          {l.tags.length ? <TagPills tags={l.tags} /> : "—"}
                        </td>
                        <td data-label="Status" className="px-3 py-4">
                          <StatusSelect id={l.id} status={l.status} label={title} />
                        </td>
                        <td data-label="Follow-up" className="px-3 py-4">
                          {followUp ? (
                            <span className={cn("block whitespace-nowrap", followUp.overdue && "font-medium text-destructive")}>
                              {followUp.label}
                              {followUp.overdue && <span className="block text-xs font-semibold uppercase tracking-wide">Overdue</span>}
                            </span>
                          ) : (
                            "—"
                          )}
                          {l.callCount > 0 && <span className="mt-0.5 block text-xs text-muted-foreground">Called {l.callCount}×</span>}
                        </td>
                        <td data-label="Actions" className={`px-3 py-4 ${stuck}`}>
                          <LeadRowActions id={l.id} title={title} status={l.status} rows={rows} notes={l.notes} courses={courses} phone={l.phone} calls={calls} followUp={followUp} people={people} assignedId={l.assignedUserId} canAssign={canAssign} assignments={assignmentsOf.get(l.id) ?? []} files={filesOf.get(l.id) ?? []} tags={l.tags} allTags={allTags} showAssign={!only} canDelete={canDelete} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </LeadSelection>
          )}

          <Pager page={page} pages={pages} total={matching} pageSize={PAGE_SIZE} hrefFor={href} />
        </section>
      )}
    </div>
  );
}
