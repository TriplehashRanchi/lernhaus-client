// Dates are shown in Indian Standard Time.
const TZ = "Asia/Kolkata";

function parts(date, options) {
  return Object.fromEntries(new Intl.DateTimeFormat("en-IN", { ...options, timeZone: TZ }).formatToParts(date).map((p) => [p.type, p.value]));
}

// "12 Nov, 2026"
export function formatDate(date) {
  const p = parts(new Date(date), { day: "numeric", month: "short", year: "numeric" });
  return `${p.day} ${p.month}, ${p.year}`;
}

// "12 Nov, 2026 · 6:30 pm"
export function formatDateTime(date) {
  const p = parts(new Date(date), { hour: "numeric", minute: "2-digit", hour12: true });
  return `${formatDate(date)} · ${p.hour}:${p.minute} ${String(p.dayPeriod).toLowerCase()}`;
}
