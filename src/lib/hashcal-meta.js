// What the HashCal screens share. Safe to use in the browser.

// HashCal lets only a booking's own host change it; the list can also hold team members' bookings.
export const canChangeBooking = (booking, account) => booking.userId === account.userId && booking.status !== "cancelled";

// Answers to tick-box questions arrive as a JSON list.
export function formatAnswer(value) {
  const text = String(value ?? "");
  if (!text.startsWith("[")) return text;
  try {
    const list = JSON.parse(text);
    return Array.isArray(list) ? list.join(", ") : text;
  } catch {
    return text;
  }
}

// Where a school creates its API key, in HashCal.
export const HASHCAL_KEY_URL = "https://cal.hashboard.in/settings#api-key";

export const BOOKINGS_PATH = "/dashboard/bookings";
export const PAGES_PATH = "/dashboard/bookings/pages";

export const DURATIONS = [15, 30, 45, 60, 90, 120];
export const LOCATIONS = [
  { value: "zoom", label: "Zoom" },
  { value: "google_meet", label: "Google Meet" },
  { value: "auto", label: "Auto (assigned member's choice)" },
  { value: "phone", label: "Phone" },
  { value: "in-person", label: "In person" },
];
export const QUESTION_TYPES = [
  { value: "text", label: "Short text" },
  { value: "phone", label: "Phone number" },
  { value: "email", label: "Email address" },
  { value: "dropdown", label: "Dropdown" },
  { value: "checkbox", label: "Checkboxes" },
  { value: "yes_no", label: "Yes / No" },
  { value: "upload", label: "File upload" },
];
export const hasChoices = (type) => type === "dropdown" || type === "checkbox";
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Weekly hours: HashCal keeps one row per time window, the form keeps a list per day. 0 is Sunday.
export function toWeek(availability) {
  const week = DAYS.map(() => []);
  for (const { dayOfWeek, startTime, endTime } of availability ?? []) week[dayOfWeek]?.push({ startTime, endTime });
  for (const day of week) day.sort((a, b) => a.startTime.localeCompare(b.startTime));
  return week;
}

export const fromWeek = (week) => week.flatMap((day, dayOfWeek) => day.map(({ startTime, endTime }) => ({ dayOfWeek, startTime, endTime })));

export function weekError(week) {
  const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? "");
  for (const [i, day] of week.entries()) {
    if (day.some((w) => !isTime(w.startTime) || !isTime(w.endTime) || w.endTime <= w.startTime)) return `${DAYS[i]}: the end time must be after the start time.`;
    const sorted = [...day].sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (sorted.some((w, n) => n && w.startTime < sorted[n - 1].endTime)) return `${DAYS[i]} has overlapping times.`;
  }
  return null;
}

const PAGE_FIELDS = ["title", "slug", "description", "redirectUrl", "duration", "locationType", "locationValue", "timezone", "bufferTime", "minNotice", "maxDays", "active"];

// Only what this dashboard manages. Anything else on a page was set in HashCal and must stay as it is, and the
// description is left out unless it changed, so formatting our editor doesn't have survives.
export function pagePayload(values, original) {
  const body = {};
  for (const field of PAGE_FIELDS) if (values[field] !== undefined) body[field] = values[field];
  if (original && "description" in body && (body.description || "") === (original.description || "")) delete body.description;
  return body;
}
