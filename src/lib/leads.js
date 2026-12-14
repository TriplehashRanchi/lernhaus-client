import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/dates";
import { LEAD_STATUSES, leadStatus } from "@/lib/lead-meta";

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

// from and to are days (India time) the lead was received, both counted.
export function leadWhere(creatorId, { q = "", status = "", source = "", from = "", to = "" } = {}) {
  const start = istDay(from);
  const last = istDay(to);
  const received = { ...(start ? { gte: start } : {}), ...(last ? { lt: new Date(last.getTime() + 24 * 60 * 60 * 1000) } : {}) };
  const digits = q.replace(/[\s().-]/g, "");
  return {
    creatorId,
    ...(LEAD_STATUSES.some((s) => s.key === status) ? { status } : {}),
    ...(source ? { source } : {}),
    ...(start || last ? { createdAt: received } : {}),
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

export async function updateLead({ creatorId, id, status, notes }) {
  const data = {};
  if (status !== undefined) {
    if (!LEAD_STATUSES.some((s) => s.key === status)) return { error: "Unknown status." };
    data.status = status;
  }
  if (notes !== undefined) data.notes = text(notes, 5000);
  const { count } = await db.lead.updateMany({ where: { id: String(id ?? ""), creatorId }, data });
  return count ? { ok: true } : { error: "That lead is no longer there." };
}

export async function deleteLead({ creatorId, id }) {
  const { count } = await db.lead.deleteMany({ where: { id: String(id ?? ""), creatorId } });
  return count ? { ok: true } : { error: "That lead is no longer there." };
}

export async function leadsCsv(creatorId) {
  const leads = await db.lead.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" }, take: 10000 });
  const extraKeys = [...new Set(leads.flatMap((l) => Object.keys(l.extra ?? {})))];
  return toCsv([
    ["Name", "Email", "Phone", "Status", "Source", "Interested in", "Message", "Notes", "Received", ...extraKeys],
    ...leads.map((l) => [l.name, l.email, l.phone, leadStatus(l.status).label, l.source, l.interest, l.message, l.notes, formatDateTime(l.createdAt), ...extraKeys.map((k) => l.extra?.[k])]),
  ]);
}
