import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { isAdminMember, hasModule, teamMemberName } from "@/lib/team";
import { toCsv } from "@/lib/csv";
import { leadFilePaths } from "@/lib/lead-files";
import { formatDateTime } from "@/lib/dates";
import { CALL_OUTCOMES, LEAD_STATUSES, MAX_TAGS, callOutcome, cleanTag, leadStatus } from "@/lib/lead-meta";

// Leads come in through each school's secret webhook address, from any website or form tool. Field names differ
// from tool to tool, so the common ones are recognised and everything else is kept in `extra`.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EXTRA = 40;
const KNOWN = {
  name: ["name", "fullname", "yourname"],
  firstName: ["firstname"],
  lastName: ["lastname"],
  email: ["email", "emailaddress", "emailid", "youremail"],
  phone: ["phone", "phonenumber", "mobile", "mobilenumber", "mobileno", "contactnumber", "whatsapp", "whatsappnumber"],
  source: ["source", "leadsource", "utmsource"],
  interest: ["interest", "interestedin", "course", "service", "product"],
  message: ["message", "comments", "comment", "query", "enquiry", "yourmessage"],
};
const FIELD_OF = new Map(Object.entries(KNOWN).flatMap(([field, names]) => names.map((n) => [n, field])));
// Some tools wrap the answers in an object of one of these names.
const WRAPPERS = new Set(["data", "lead", "fields"]);

const text = (value, max) => {
  const s = value !== null && typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
  return s.trim().slice(0, max);
};

// Digits only, with a leading + if there was one. null when it cannot be a phone number.
export function normalPhone(value) {
  const raw = String(value ?? "").trim();
  if (!/^\+?[\d\s().-]+$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return raw.startsWith("+") ? `+${digits}` : digits;
}

// What a webhook call said, as lead fields. Returns { lead } or { error }.
export function parseLead(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Send the lead's fields as a JSON object or a form." };
  const entries = Object.entries(body).flatMap(([key, value]) =>
    WRAPPERS.has(key.toLowerCase()) && value && typeof value === "object" && !Array.isArray(value) ? Object.entries(value) : [[key, value]]
  );
  const found = {};
  const extra = new Map();
  const keep = (key, value) => {
    const k = text(key, 60);
    const v = text(value, 1000);
    if (k && v && extra.size < MAX_EXTRA) extra.set(k, v);
  };
  for (const [key, value] of entries) {
    const field = FIELD_OF.get(key.toLowerCase().replace(/[^a-z0-9]/g, ""));
    if (field && !found[field] && text(value, 1)) found[field] = { key, value };
    else keep(key, value);
  }

  const email = text(found.email?.value, 255).toLowerCase();
  const goodEmail = EMAIL.test(email) && email.length <= 254 ? email : null;
  if (found.email && !goodEmail) keep(found.email.key, found.email.value);
  const phone = normalPhone(found.phone?.value);
  if (found.phone && !phone) keep(found.phone.key, found.phone.value);
  if (!goodEmail && !phone) return { error: "A lead needs a valid email or phone number." };

  const full = [found.firstName?.value, found.lastName?.value].map((v) => text(v, 100)).filter(Boolean).join(" ");
  return {
    lead: {
      name: text(found.name?.value, 120) || full.slice(0, 120),
      email: goodEmail,
      phone,
      source: text(found.source?.value, 80),
      interest: text(found.interest?.value, 160),
      message: text(found.message?.value, 2000),
      extra: Object.fromEntries(extra),
    },
  };
}

// Saves a parsed lead. The same email or phone again updates that lead: what is new replaces what was there, and
// the status and notes are left alone.
export async function saveLead(creatorId, lead, retry = true) {
  const byEmail = lead.email ? await db.lead.findUnique({ where: { creatorId_email: { creatorId, email: lead.email } } }) : null;
  const byPhone = lead.phone ? await db.lead.findUnique({ where: { creatorId_phone: { creatorId, phone: lead.phone } } }) : null;
  const old = byEmail ?? byPhone;
  try {
    if (!old) {
      const made = await db.lead.create({ data: { creatorId, ...lead } });
      return { id: made.id, created: true };
    }
    const data = {};
    for (const f of ["name", "source", "interest", "message"]) if (lead[f]) data[f] = lead[f];
    const extra = { ...old.extra, ...lead.extra };
    // An email or phone is only filled in when the lead had none and no other lead holds it. A different one is kept aside.
    for (const [f, other, label] of [["email", byEmail, "Other email"], ["phone", byPhone, "Other phone"]]) {
      if (!lead[f] || lead[f] === old[f]) continue;
      if (!old[f] && !other) data[f] = lead[f];
      else extra[label] = lead[f];
    }
    data.extra = Object.fromEntries(Object.entries(extra).slice(-MAX_EXTRA));
    await db.lead.update({ where: { id: old.id }, data });
    return { id: old.id, created: false };
  } catch (error) {
    // Two calls for the same person at once: the other one got there first, so update theirs.
    if (retry && error?.code === "P2002") return saveLead(creatorId, lead, false);
    throw error;
  }
}

const newKey = () => randomBytes(24).toString("base64url");

export async function leadKey(creatorId) {
  const hook = await db.leadHook.upsert({ where: { creatorId }, update: {}, create: { creatorId, key: newKey() } });
  return hook.key;
}

export async function replaceLeadKey(creatorId) {
  const key = newKey();
  await db.leadHook.upsert({ where: { creatorId }, update: { key }, create: { creatorId, key } });
  return key;
}

// Which of these leads are already the school's students: their email -> the school's courses they are enrolled in.
// Only this school's own courses count.
export async function studentCourses(creatorId, emails) {
  const wanted = [...new Set(emails.filter(Boolean))];
  if (!wanted.length) return new Map();
  const enrollments = await db.enrollment.findMany({
    where: { course: { creatorId }, user: { email: { in: wanted, mode: "insensitive" } } },
    orderBy: { createdAt: "asc" },
    select: { user: { select: { email: true } }, course: { select: { title: true } } },
  });
  const map = new Map();
  for (const e of enrollments) {
    const email = e.user.email.toLowerCase();
    map.set(email, [...(map.get(email) ?? []), e.course.title]);
  }
  return map;
}

// The start of a "YYYY-MM-DD" day in India, or null when it is not a real date.
function istDay(value) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+05:30`) : null;
  return day && !Number.isNaN(day.getTime()) ? day : null;
}

// Today's date in India, "YYYY-MM-DD".
export const istToday = (now = new Date()) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);

const DAY_MS = 24 * 60 * 60 * 1000;

// The list a telecaller works from: "today" (a call due today), "overdue" (due on an earlier day) or "new" (never called).
function viewWhere(view, now = new Date(), me = "") {
  if (view === "mine") return me ? { assignedUserId: me } : { id: "" };
  const today = istDay(istToday(now));
  if (view === "today") return { nextFollowUpAt: { gte: today, lt: new Date(today.getTime() + DAY_MS) } };
  if (view === "overdue") return { nextFollowUpAt: { lt: today } };
  if (view === "new") return { callCount: 0, status: "NEW" };
  return {};
}

// How many leads each list holds, for the numbers on the tabs.
// `me` is the signed-in person's user id; `only` limits everything to the leads given to that person.
export async function leadViewCounts(creatorId, { me = "", only = "" } = {}) {
  const [mine, today, overdue, fresh] = await Promise.all(
    ["mine", "today", "overdue", "new"].map((v) => db.lead.count({ where: { creatorId, ...(only ? { assignedUserId: only } : {}), ...viewWhere(v, new Date(), me) } }))
  );
  return { mine, today, overdue, new: fresh };
}

// from and to are days (India time) the lead was received, both counted. view: see viewWhere.
// assignee: "none" for leads nobody has, or a person's user id. me: the signed-in user (for the "mine" list).
// only: forces the list to the leads given to that user, whatever else is asked (a member who sees only their own).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function leadWhere(creatorId, { q = "", status = "", source = "", tag = "", from = "", to = "", view = "", assignee = "", me = "", only = "" } = {}) {
  const start = istDay(from);
  const last = istDay(to);
  const received = { ...(start ? { gte: start } : {}), ...(last ? { lt: new Date(last.getTime() + 24 * 60 * 60 * 1000) } : {}) };
  const digits = q.replace(/[\s().-]/g, "");
  return {
    creatorId,
    ...(LEAD_STATUSES.some((s) => s.key === status) ? { status } : {}),
    ...(source ? { source } : {}),
    ...(cleanTag(tag) ? { tags: { has: cleanTag(tag) } } : {}),
    ...(start || last ? { createdAt: received } : {}),
    ...viewWhere(view, new Date(), me),
    ...(only ? { assignedUserId: only } : assignee === "none" ? { assignedUserId: null } : UUID.test(assignee) ? { assignedUserId: assignee } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            ...(/^\+?\d+$/.test(digits) ? [{ phone: { contains: digits } }] : []),
          ],
        }
      : {}),
  };
}

export async function updateLead({ creatorId, id, status, notes, only = "" }) {
  const data = {};
  if (status !== undefined) {
    if (!LEAD_STATUSES.some((s) => s.key === status)) return { error: "Unknown status." };
    data.status = status;
  }
  if (notes !== undefined) data.notes = text(notes, 5000);
  const { count } = await db.lead.updateMany({ where: { id: String(id ?? ""), creatorId, ...(only ? { assignedUserId: only } : {}) }, data });
  return count ? { ok: true } : { error: "That lead is no longer there." };
}

const FOLLOW_UP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// A follow-up time typed as "YYYY-MM-DDTHH:mm" (India time): a Date, null for none, or undefined when it is not valid.
export function parseFollowUp(value, now = new Date()) {
  if (value === null || value === undefined || value === "") return null;
  if (!FOLLOW_UP.test(String(value))) return undefined;
  const at = new Date(`${value}:00+05:30`);
  if (Number.isNaN(at.getTime())) return undefined;
  if (at.getTime() < now.getTime() - 5 * 60000 || at.getTime() > now.getTime() + 400 * DAY_MS) return undefined;
  return at;
}

// A call made to a lead: kept in its history, and the lead's status, call count and next follow-up follow from it.
// The follow-up is replaced by the one given here (none clears it): the call took care of the old one.
export async function logCall({ creatorId, id, by = {}, outcome, note = "", minutes, followUp = null, only = "" }) {
  if (!CALL_OUTCOMES.some((o) => o.key === outcome)) return { error: "Pick what came of the call." };
  const at = parseFollowUp(followUp);
  if (at === undefined) return { error: "Pick a follow-up time that has not passed yet." };
  const mins = minutes === "" || minutes === null || minutes === undefined ? null : Number(minutes);
  if (mins !== null && (!Number.isFinite(mins) || mins < 0 || mins > 600)) return { error: "The length of the call is a number of minutes." };
  const lead = await db.lead.findFirst({ where: { id: String(id ?? ""), creatorId, ...(only ? { assignedUserId: only } : {}) }, select: { id: true, status: true } });
  if (!lead) return { error: "That lead is no longer there." };
  const now = new Date();
  const status = lead.status === "CONVERTED" ? lead.status : callOutcome(outcome).status;
  await db.$transaction([
    db.leadCall.create({
      data: {
        leadId: lead.id,
        creatorId,
        byUserId: by.userId ?? null,
        byName: text(by.name, 120),
        outcome,
        note: text(note, 2000),
        durationSec: mins === null ? null : Math.round(mins * 60),
        followUpAt: at,
        calledAt: now,
      },
    }),
    db.lead.update({ where: { id: lead.id }, data: { status, callCount: { increment: 1 }, lastCalledAt: now, nextFollowUpAt: at } }),
  ]);
  return { ok: true };
}

// Sets or clears the time of the next call, without logging a call.
export async function setFollowUp({ creatorId, id, followUp, only = "" }) {
  const at = parseFollowUp(followUp);
  if (at === undefined) return { error: "Pick a follow-up time that has not passed yet." };
  const { count } = await db.lead.updateMany({ where: { id: String(id ?? ""), creatorId, ...(only ? { assignedUserId: only } : {}) }, data: { nextFollowUpAt: at } });
  return count ? { ok: true } : { error: "That lead is no longer there." };
}

// What this person may do with leads. A member who "sees only their own" works on the leads given to them; they cannot
// assign, delete, export or see the webhook address. Assigning is for the owner and admins.
export function leadAccess({ user, member }) {
  const admin = !member || isAdminMember(member);
  const own = Boolean(member?.ownLeadsOnly) && !admin;
  return { me: user.id, only: own ? user.id : "", canAssign: admin, canManage: !own, canDelete: admin };
}

// The people leads can be given to: the owner and the team members who have signed in and may use Leads.
export async function assignees(creatorId) {
  const [creator, members] = await Promise.all([
    db.creator.findUnique({ where: { id: creatorId }, select: { userId: true, displayName: true, user: { select: { name: true, email: true } } } }),
    db.teamMember.findMany({ where: { creatorId, userId: { not: null } }, orderBy: { invitedAt: "asc" }, select: { userId: true, modules: true, ownLeadsOnly: true, user: { select: { name: true, email: true } } } }),
  ]);
  const list = [];
  if (creator?.userId) list.push({ id: creator.userId, name: creator.displayName || teamMemberName(creator.user), role: "Owner" });
  for (const m of members) if (hasModule(m, "leads")) list.push({ id: m.userId, name: teamMemberName(m.user), role: m.ownLeadsOnly ? "Telecaller" : "Team" });
  return list;
}

// The ids a bulk action covers: the ticked leads ({ ids }) or every lead matching the filters ({ filters }).
async function selectedIds(creatorId, selection, { me, only }) {
  if (Array.isArray(selection?.ids)) {
    const ids = [...new Set(selection.ids.map(String))].slice(0, 5000);
    const rows = await db.lead.findMany({ where: { id: { in: ids }, creatorId, ...(only ? { assignedUserId: only } : {}) }, select: { id: true } });
    return rows.map((r) => r.id);
  }
  if (selection?.filters && typeof selection.filters === "object") {
    const rows = await db.lead.findMany({ where: leadWhere(creatorId, { ...selection.filters, me, only }), orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true }, take: 10000 });
    return rows.map((r) => r.id);
  }
  return [];
}

// Gives leads to one person ({ to }), shares them among several in turn ({ evenly: [ids] }), or takes them back ({ to: null }).
export async function assignLeads({ creatorId, by = "", selection, to, evenly, me = "", only = "" }) {
  const people = await assignees(creatorId);
  const named = new Map(people.map((p) => [p.id, p.name]));
  let targets;
  if (Array.isArray(evenly)) {
    targets = [...new Set(evenly.map(String))];
    if (targets.length < 2) return { error: "Pick at least two people to share the leads between." };
  } else {
    targets = [to ?? null];
  }
  if (targets.some((t) => t !== null && !named.has(t))) return { error: "That person cannot be given leads." };
  const ids = await selectedIds(creatorId, selection, { me, only });
  if (!ids.length) return { error: "No leads selected." };
  const groups = new Map(targets.map((t) => [t, []]));
  ids.forEach((id, i) => groups.get(targets[i % targets.length]).push(id));
  await db.$transaction(
    [...groups].flatMap(([target, list]) =>
      list.length
        ? [
            db.lead.updateMany({ where: { id: { in: list }, creatorId }, data: { assignedUserId: target } }),
            db.leadAssignment.createMany({ data: list.map((leadId) => ({ leadId, creatorId, toUserId: target, toName: target ? named.get(target) : "", byName: text(by, 120) })) }),
          ]
        : []
    )
  );
  return { ok: true, count: ids.length };
}

// ---------------------------------------------------------------- tags

// Every tag the school uses, the most used first: [{ tag, count }]. `only` limits it to the leads given to that user.
export async function schoolTags(creatorId, only = "") {
  const rows = await db.$queryRaw`
    SELECT t AS tag, count(*)::int AS count
    FROM "Lead", unnest("tags") AS t
    WHERE "creatorId" = ${creatorId} AND (${only} = '' OR "assignedUserId"::text = ${only})
    GROUP BY t ORDER BY count DESC, t LIMIT 200`;
  return rows.map((r) => ({ tag: r.tag, count: r.count }));
}

// Puts tags on leads ({ ids } or { filters }, see selectedIds). A tag the school already has is written the way it was
// first written, so "hot" and "Hot" are one tag. A lead keeps at most MAX_TAGS tags; the oldest ones stay.
export async function tagLeads({ creatorId, selection, tags, me = "", only = "" }) {
  const wanted = [];
  for (const raw of Array.isArray(tags) ? tags : [tags]) {
    const t = cleanTag(raw);
    if (t && !wanted.some((w) => w.toLowerCase() === t.toLowerCase())) wanted.push(t);
  }
  if (!wanted.length) return { error: "Type a tag first." };
  if (wanted.length > MAX_TAGS) return { error: `Add up to ${MAX_TAGS} tags at a time.` };
  const have = await schoolTags(creatorId);
  const list = wanted.map((t) => have.find((h) => h.tag.toLowerCase() === t.toLowerCase())?.tag ?? t);
  const ids = await selectedIds(creatorId, selection, { me, only });
  if (!ids.length) return { error: "No leads selected." };
  await db.$executeRaw`
    UPDATE "Lead" SET "tags" = (
      SELECT COALESCE(array_agg(t ORDER BY o), ARRAY[]::text[]) FROM (
        SELECT t, o FROM (
          SELECT DISTINCT ON (t) t, o FROM unnest("tags" || ${list}::text[]) WITH ORDINALITY AS u(t, o) ORDER BY t, o
        ) d ORDER BY o LIMIT ${MAX_TAGS}
      ) k
    )
    WHERE "creatorId" = ${creatorId} AND "id" = ANY(${ids}::text[])`;
  return { ok: true, count: ids.length };
}

// Takes a tag off leads.
export async function untagLeads({ creatorId, selection, tag, me = "", only = "" }) {
  const t = cleanTag(tag);
  if (!t) return { error: "Pick a tag to remove." };
  const ids = await selectedIds(creatorId, selection, { me, only });
  if (!ids.length) return { error: "No leads selected." };
  await db.$executeRaw`UPDATE "Lead" SET "tags" = array_remove("tags", ${t}) WHERE "creatorId" = ${creatorId} AND "id" = ANY(${ids}::text[])`;
  return { ok: true, count: ids.length };
}

export async function bulkStatus({ creatorId, selection, status, me = "", only = "" }) {
  if (!LEAD_STATUSES.some((s) => s.key === status)) return { error: "Unknown status." };
  const ids = await selectedIds(creatorId, selection, { me, only });
  if (!ids.length) return { error: "No leads selected." };
  await db.lead.updateMany({ where: { id: { in: ids }, creatorId }, data: { status } });
  return { ok: true, count: ids.length };
}

export async function bulkDelete({ creatorId, selection, me = "" }) {
  const ids = await selectedIds(creatorId, selection, { me, only: "" });
  if (!ids.length) return { error: "No leads selected." };
  const paths = await leadFilePaths(creatorId, ids);
  await db.lead.deleteMany({ where: { id: { in: ids }, creatorId } });
  return { ok: true, count: ids.length, paths };
}

export async function deleteLead({ creatorId, id }) {
  const paths = await leadFilePaths(creatorId, [String(id ?? "")]);
  const { count } = await db.lead.deleteMany({ where: { id: String(id ?? ""), creatorId } });
  return count ? { ok: true, paths } : { error: "That lead is no longer there." };
}

// filters: what the leads page is filtered by (see leadWhere); without it every lead is exported.
export async function leadsCsv(creatorId, only = "", { filters = null, me = "" } = {}) {
  const where = filters ? leadWhere(creatorId, { ...filters, me, only }) : { creatorId, ...(only ? { assignedUserId: only } : {}) };
  const leads = await db.lead.findMany({ where, orderBy: { createdAt: "desc" }, take: 10000 });
  const extraKeys = [...new Set(leads.flatMap((l) => Object.keys(l.extra ?? {})))];
  const names = new Map((await assignees(creatorId)).map((p) => [p.id, p.name]));
  return toCsv([
    ["Name", "Email", "Phone", "Status", "Assigned to", "Tags", "Source", "Interested in", "Message", "Notes", "Received", "Calls", "Last called", "Next follow-up", ...extraKeys],
    ...leads.map((l) => [
      l.name,
      l.email,
      l.phone,
      leadStatus(l.status).label,
      l.assignedUserId ? (names.get(l.assignedUserId) ?? "Former member") : "",
      l.tags.join(", "),
      l.source,
      l.interest,
      l.message,
      l.notes,
      formatDateTime(l.createdAt),
      l.callCount,
      l.lastCalledAt ? formatDateTime(l.lastCalledAt) : "",
      l.nextFollowUpAt ? formatDateTime(l.nextFollowUpAt) : "",
      ...extraKeys.map((k) => l.extra?.[k]),
    ]),
  ]);
}

// ---------------------------------------------------------------- bulk upload

// Adds the leads of an uploaded file. items are [{ row, lead } | { row, error }] (see lib/lead-import.js). A lead whose
// email or phone is already in Leads (or earlier in the same file) is skipped, so nothing existing is changed. They
// arrive unassigned; the owner gives them out with the bulk Assign.
export async function importLeads({ creatorId, items }) {
  const problems = items.filter((i) => i.error).map((i) => ({ row: i.row, error: i.error }));
  const good = items.filter((i) => i.lead);
  const emails = good.map((i) => i.lead.email).filter(Boolean);
  const phones = good.map((i) => i.lead.phone).filter(Boolean);
  const takenEmail = new Set();
  const takenPhone = new Set();
  for (let at = 0; at < Math.max(emails.length, phones.length); at += 1000) {
    const found = await db.lead.findMany({
      where: { creatorId, OR: [{ email: { in: emails.slice(at, at + 1000) } }, { phone: { in: phones.slice(at, at + 1000) } }] },
      select: { email: true, phone: true },
    });
    for (const f of found) (f.email && takenEmail.add(f.email), f.phone && takenPhone.add(f.phone));
  }
  const fresh = [];
  let duplicates = 0;
  for (const { lead } of good) {
    if ((lead.email && takenEmail.has(lead.email)) || (lead.phone && takenPhone.has(lead.phone))) {
      duplicates++;
      continue;
    }
    if (lead.email) takenEmail.add(lead.email);
    if (lead.phone) takenPhone.add(lead.phone);
    fresh.push({ creatorId, ...lead, source: lead.source || "Upload" });
  }
  let added = 0;
  for (let at = 0; at < fresh.length; at += 1000) {
    const part = fresh.slice(at, at + 1000);
    const made = await db.lead.createMany({ data: part, skipDuplicates: true });
    added += made.count;
  }
  return { ok: true, added, duplicates: duplicates + (fresh.length - added), invalid: problems.length, problems: problems.slice(0, 20) };
}
