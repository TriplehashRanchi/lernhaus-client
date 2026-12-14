// Pure workshop helpers, safe for the browser too (no database). Database parts are in workshops.js.
// Workshops: live sessions for the buyers of chosen offers. A workshop is one session or a series
// (daily or on chosen weekdays); every session is stored as a WorkshopOccurrence so lists, filters and
// "Occurrence 3 of 10" are plain queries. Times are entered in the workshop's own time zone and stored in UTC.

export const PLATFORMS = [
  { value: "ZOOM_MEETING", label: "In-built Zoom Meeting (300 participants)", short: "Zoom Meeting", zoom: true },
  { value: "ZOOM_WEBINAR", label: "In-built Zoom Webinar (500 participants)", short: "Zoom Webinar", zoom: true },
  { value: "CUSTOM", label: "Custom Meeting Platform (like Google Meet, Zoom, etc.)", short: "Custom meeting link", zoom: false },
];
export const isZoomPlatform = (p) => p === "ZOOM_MEETING" || p === "ZOOM_WEBINAR";
export const platformInfo = (p) => PLATFORMS.find((x) => x.value === p) ?? PLATFORMS[2];

// Most-used zones first; the list the creator picks the session time in.
export const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Kathmandu",
  "Asia/Dhaka",
  "Asia/Karachi",
  "Asia/Riyadh",
  "Asia/Tokyo",
  "Asia/Hong_Kong",
  "Australia/Sydney",
  "Australia/Perth",
  "Pacific/Auckland",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Moscow",
  "Africa/Johannesburg",
  "Africa/Lagos",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "UTC",
];
export const DEFAULT_TZ = "Asia/Kolkata";
export const isTimezone = (tz) => TIMEZONES.includes(tz);

export const MAX_SESSIONS = 100;
// Students may join this long before a session starts; the host button opens at the same time.
export const JOIN_EARLY_MIN = 15;

// ---------------------------------------------------------------- time zones

function zoneParts(date, tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    })
      .formatToParts(date)
      .map((x) => [x.type, x.value])
  );
  return p;
}

// How far the zone is ahead of UTC at that moment, in minutes.
export function zoneOffsetMin(date, tz) {
  const p = zoneParts(date, tz);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

// The UTC moment of a wall-clock time in a zone (summer time handled).
export function zonedToUtc({ y, m, d, h, min }, tz) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  const first = guess - zoneOffsetMin(new Date(guess), tz) * 60000;
  const second = guess - zoneOffsetMin(new Date(first), tz) * 60000;
  return new Date(second);
}

// "(UTC+05:30) Asia/Kolkata"
export function timezoneLabel(tz, at = new Date()) {
  const off = zoneOffsetMin(at, tz);
  const sign = off < 0 ? "-" : "+";
  const a = Math.abs(off);
  return `(UTC${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}) ${tz.replace(/_/g, " ")}`;
}

// The wall-clock date and time of a moment in a zone, for the edit form: { date: "YYYY-MM-DD", time: "HH:mm" }.
export function toZonedInput(date, tz) {
  const p = zoneParts(new Date(date), tz);
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${String(+p.hour % 24).padStart(2, "0")}:${p.minute}` };
}

// "Dec 15, 2026" in the zone.
export function zonedDayLabel(date, tz) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "short", day: "numeric", year: "numeric" }).format(new Date(date));
}

// "11:00 AM"
export function zonedTime(date, tz) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(date));
}

// "IST", "GMT+4"...
export function zoneShortName(date, tz) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date(date));
  const name = p.find((x) => x.type === "timeZoneName")?.value ?? tz;
  return tz === "Asia/Kolkata" ? "IST" : name;
}

// ---------------------------------------------------------------- schedule

const DAY = 86400000;

// Every session of a workshop: [{ number, startsAt, endsAt }], at most MAX_SESSIONS.
//   start: { date: "YYYY-MM-DD", time: "HH:mm" } in tz
//   recurrence: null, or { frequency: "DAILY"|"WEEKLY", interval (1-30), weekdays: [0=Sun..6], count (1-100) }
export function buildSessions({ start, tz, durationMin, recurrence }) {
  const [y, m, d] = start.date.split("-").map(Number);
  const [h, min] = start.time.split(":").map(Number);
  const at = (dayIndex) => {
    const day = new Date(Date.UTC(y, m - 1, d) + dayIndex * DAY);
    const s = zonedToUtc({ y: day.getUTCFullYear(), m: day.getUTCMonth() + 1, d: day.getUTCDate(), h, min }, tz);
    return { startsAt: s, endsAt: new Date(s.getTime() + durationMin * 60000) };
  };
  if (!recurrence) return [{ number: 1, ...at(0) }];

  const count = Math.min(Math.max(recurrence.count | 0, 1), MAX_SESSIONS);
  const interval = Math.min(Math.max(recurrence.interval | 0, 1), 30);
  const out = [];
  if (recurrence.frequency === "DAILY") {
    for (let i = 0; out.length < count; i += interval) out.push({ number: out.length + 1, ...at(i) });
    return out;
  }
  // WEEKLY: on the chosen weekdays of every `interval`-th week, counted from the start date's week (Sunday first).
  const startDow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const days = new Set(recurrence.weekdays?.length ? recurrence.weekdays : [startDow]);
  for (let i = 0; out.length < count && i < 366 * 5; i++) {
    const dow = (startDow + i) % 7;
    const week = Math.floor((startDow + i) / 7);
    if (week % interval === 0 && days.has(dow)) out.push({ number: out.length + 1, ...at(i) });
  }
  return out;
}

// Reads and checks the recurrence the form sent. Returns { value } (null = one session) or { error }.
export function parseRecurrence(input) {
  if (!input || !input.on) return { value: null };
  const frequency = input.frequency === "DAILY" ? "DAILY" : "WEEKLY";
  const interval = parseInt(input.interval, 10);
  if (!(interval >= 1 && interval <= 30)) return { error: "Repeat every 1 to 30 " + (frequency === "DAILY" ? "days" : "weeks") };
  const count = parseInt(input.count, 10);
  if (!(count >= 2 && count <= MAX_SESSIONS)) return { error: `Choose 2 to ${MAX_SESSIONS} sessions` };
  const weekdays = frequency === "WEEKLY" ? [...new Set((input.weekdays ?? []).map(Number).filter((n) => n >= 0 && n <= 6))].sort() : [];
  if (frequency === "WEEKLY" && weekdays.length === 0) return { error: "Choose at least one day of the week" };
  return { value: { frequency, interval, weekdays, count } };
}

// "Every week on Tue, Thu · 10 sessions"
export function recurrenceLabel(r) {
  if (!r) return "One session";
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const every = r.interval > 1 ? `Every ${r.interval} ${r.frequency === "DAILY" ? "days" : "weeks"}` : r.frequency === "DAILY" ? "Every day" : "Every week";
  const on = r.frequency === "WEEKLY" ? ` on ${r.weekdays.map((d) => names[d]).join(", ")}` : "";
  return `${every}${on} · ${r.count} sessions`;
}

// Where a session stands for joining: "early" (not open yet), "open" or "ended".
export function joinState(occ, now = new Date()) {
  if (now >= new Date(occ.endsAt)) return "ended";
  if (now.getTime() >= new Date(occ.startsAt).getTime() - JOIN_EARLY_MIN * 60000) return "open";
  return "early";
}

// A meeting link the creator pastes: https only.
export function cleanMeetingUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { error: "Paste the meeting link" };
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return { error: "Enter a valid link, like https://meet.google.com/abc-defg-hij" };
  }
  if (url.protocol !== "https:" || !url.hostname.includes(".")) return { error: "Enter a valid https:// link" };
  return { value: url.toString() };
}


// An "Add to Google Calendar" link for one session.
export function googleCalendarUrl({ title, description, startsAt, endsAt, meetingUrl }) {
  const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${stamp(startsAt)}/${stamp(endsAt)}`,
    details: [description, meetingUrl && `Join: ${meetingUrl}`].filter(Boolean).join("\n\n"),
    location: meetingUrl ?? "",
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}
