import Link from "next/link";
import { Contact, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { leadKey, leadWhere, studentCourses } from "@/lib/leads";
import { LEAD_STATUSES } from "@/lib/lead-meta";
import { formatDateTime } from "@/lib/dates";
import { siteUrl } from "@/lib/site-url";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/dashboard/pager";
import { ConnectLeads, ExportLeads, LeadDetails, LeadRowActions, StatusSelect } from "@/components/leads/lead-controls";

export const metadata = { title: "Leads" };

const PAGE_SIZE = 25;
const one = (v) => (typeof v === "string" ? v : "");
const head = "px-4 py-4 font-semibold";
const field = "h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50";

export default async function LeadsPage({ searchParams }) {
  const { creator } = await requireModule("leads", "/dashboard/leads");
  const sp = await searchParams;
  const filters = { q: one(sp.q).trim().slice(0, 100), status: one(sp.status), from: one(sp.from).slice(0, 10), to: one(sp.to).slice(0, 10) };
  const where = leadWhere(creator.id, filters);

  const [total, matching] = await Promise.all([
    db.lead.count({ where: { creatorId: creator.id } }),
    db.lead.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const page = Math.min(Math.max(1, parseInt(one(sp.page), 10) || 1), pages);
  const leads = await db.lead.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const students = await studentCourses(creator.id, leads.map((l) => l.email));
  const url = creator.isDemo ? "" : `${siteUrl()}/api/webhooks/leads/${await leadKey(creator.id)}`;

  const href = (n) => {
    const params = new URLSearchParams(Object.entries({ ...filters, page: n > 1 ? String(n) : "" }).filter(([, v]) => v));
    return `/dashboard/leads${params.size ? `?${params}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
        <div className="flex gap-2">
          {total > 0 && <ExportLeads />}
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
          <form action="/dashboard/leads" role="search" className="flex flex-wrap gap-3 p-4">
            <label className="relative min-w-56 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" aria-hidden />
              <input type="search" name="q" defaultValue={filters.q} placeholder="Search by name, email or phone" aria-label="Search leads" className={`${field} w-full pl-10`} />
            </label>
            <select name="status" defaultValue={filters.status} aria-label="Status" className={field}>
              <option value="">All statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              From
              <input type="date" name="from" defaultValue={filters.from} className={`${field} text-foreground`} />
            </label>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              To
              <input type="date" name="to" defaultValue={filters.to} className={`${field} text-foreground`} />
            </label>
            <button type="submit" className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
              Filter
            </button>
            {Object.values(filters).some(Boolean) && (
              <Link href="/dashboard/leads" className="inline-flex h-11 items-center px-2 text-sm font-medium text-brand-600 hover:underline">
                Clear
              </Link>
            )}
          </form>

          {leads.length === 0 ? (
            <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
              No leads match your filters.{" "}
              <Link href="/dashboard/leads" className="font-medium text-brand-600 hover:underline">
                Clear filters
              </Link>
            </p>
          ) : (
            <div className="overflow-x-auto border-t border-border">
              <table className="stack-table w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="px-6 py-4 font-semibold">Name</th>
                    <th scope="col" className={head}>Email</th>
                    <th scope="col" className={head}>Phone</th>
                    <th scope="col" className={head}>Received</th>
                    <th scope="col" className={head}>Status</th>
                    <th scope="col" className={`${head} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => {
                    const title = l.name || l.email || l.phone;
                    const courses = students.get(l.email);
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
                        <td className="max-w-xs px-6 py-4">
                          <LeadDetails id={l.id} title={title} status={l.status} rows={rows} notes={l.notes} courses={courses} />
                          {courses && <span title={courses.join(", ")} className="ml-2 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap text-brand-700">Existing student</span>}
                        </td>
                        <td data-label="Email" className="max-w-xs px-4 py-4">
                          {l.email && <a href={`mailto:${l.email}`} className="block break-all hover:underline">{l.email}</a>}
                          {!l.email && "—"}
                        </td>
                        <td data-label="Phone" className="whitespace-nowrap px-4 py-4">
                          {l.phone ? <a href={`tel:${l.phone}`} className="hover:underline">{l.phone}</a> : "—"}
                        </td>
                        <td data-label="Received" className="whitespace-nowrap px-4 py-4">{formatDateTime(l.createdAt)}</td>
                        <td data-label="Status" className="px-4 py-4">
                          <StatusSelect id={l.id} status={l.status} label={title} />
                        </td>
                        <td data-label="Actions" className="px-4 py-4">
                          <LeadRowActions id={l.id} title={title} status={l.status} rows={rows} notes={l.notes} courses={courses} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <Pager page={page} pages={pages} total={matching} pageSize={PAGE_SIZE} hrefFor={href} />
        </section>
      )}
    </div>
  );
}
