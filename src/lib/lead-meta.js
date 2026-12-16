// The steps a lead moves through. Kept apart from lib/leads.js so browser code can use it.
export const LEAD_STATUSES = [
  { key: "NEW", label: "New", cls: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
  { key: "CONTACTED", label: "Contacted", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  { key: "NO_ANSWER", label: "No answer", cls: "bg-orange-100 text-orange-800", dot: "bg-orange-500" },
  { key: "FOLLOW_UP", label: "Follow up", cls: "bg-indigo-100 text-indigo-800", dot: "bg-indigo-500" },
  { key: "INTERESTED", label: "Interested", cls: "bg-violet-100 text-violet-800", dot: "bg-violet-500" },
  { key: "PAYMENT_PENDING", label: "Payment pending", cls: "bg-pink-100 text-pink-800", dot: "bg-pink-500" },
  { key: "CONVERTED", label: "Converted", cls: "bg-green-100 text-green-800", dot: "bg-green-500" },
  { key: "LOST", label: "Lost", cls: "bg-slate-200 text-slate-700", dot: "bg-slate-500" },
  { key: "JUNK", label: "Junk", cls: "bg-red-100 text-red-800", dot: "bg-red-500" },
];

export const leadStatus = (key) => LEAD_STATUSES.find((s) => s.key === key) ?? LEAD_STATUSES[0];

// What can come of a call. Logging one also moves the lead to `status` (a lead already Converted stays so).
export const CALL_OUTCOMES = [
  { key: "CONNECTED", label: "Connected", status: "CONTACTED" },
  { key: "INTERESTED", label: "Interested", status: "INTERESTED" },
  { key: "CALL_BACK", label: "Call back", status: "FOLLOW_UP" },
  { key: "NO_ANSWER", label: "No answer", status: "NO_ANSWER" },
  { key: "BUSY", label: "Busy", status: "NO_ANSWER" },
  { key: "NOT_INTERESTED", label: "Not interested", status: "LOST" },
  { key: "WRONG_NUMBER", label: "Wrong number", status: "JUNK" },
];

export const callOutcome = (key) => CALL_OUTCOMES.find((o) => o.key === key) ?? CALL_OUTCOMES[0];

// The lists above the table. "" is every lead.
export const LEAD_VIEWS = [
  { key: "", label: "All" },
  { key: "mine", label: "Mine" },
  { key: "today", label: "Today" },
  { key: "overdue", label: "Overdue" },
  { key: "new", label: "New" },
];

// Tags: labels a school makes up for its leads. A tag is short text; its colour comes from its name, so the same
// tag always looks the same.
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 30;

// A tag as it is kept: spaces tidied and cut to length. "" when nothing is left.
export const cleanTag = (value) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH).trim();

const TAG_COLORS = [
  "bg-sky-100 text-sky-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
  "bg-orange-100 text-orange-800",
  "bg-fuchsia-100 text-fuchsia-800",
];

export function tagColor(tag) {
  let h = 0;
  for (const c of String(tag).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length];
}

// The number for a wa.me link: digits only, with India's 91 put in front of a 10-digit number.
export function whatsappNumber(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

const pad = (n) => String(n).padStart(2, "0");

// A time for the follow-up box, as "YYYY-MM-DDTHH:mm" in India time: `days` from today at `hour`.
export function followUpPreset(days, hour = 11, now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60000);
  ist.setUTCDate(ist.getUTCDate() + days);
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}T${pad(hour)}:00`;
}
