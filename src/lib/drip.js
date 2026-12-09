// How a course releases its sections to a student after they buy.
// The student player (M6) applies these rules; this file only describes and validates them.

export const DRIP_TYPES = [
  {
    value: "ENROLMENT_DATE",
    label: "Student enrolment date",
    help: "Each section unlocks a set number of days after the student joins. Everyone has their own schedule.",
  },
  {
    value: "SPECIFIC_DATE",
    label: "On a specific date",
    help: "Each section unlocks at a fixed date and time (IST) for every student.",
  },
  {
    value: "COMPLETION",
    label: "By completion",
    help: "A section unlocks when the student has completed every chapter of the previous section.",
  },
  {
    value: "NO_DRIP",
    label: "No drip",
    help: "Everything is available as soon as the student joins.",
  },
];

export const isDripType = (value) => DRIP_TYPES.some((t) => t.value === value);

// Dates are entered and shown in Indian Standard Time and stored in UTC.
const IST_OFFSET = "+05:30";

// Date -> "YYYY-MM-DDTHH:mm" in IST, the format a datetime-local input uses.
export function toIstInput(date) {
  if (!date) return "";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d
    .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata", hour12: false })
    .slice(0, 16)
    .replace(" ", "T");
}

// "YYYY-MM-DDTHH:mm" (IST) -> { value: Date | null } or { error }. Empty means "no date".
export function fromIstInput(input) {
  const raw = String(input ?? "").trim();
  if (raw === "") return { value: null };
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return { error: "Enter a valid date and time" };
  const d = new Date(`${raw}:00${IST_OFFSET}`);
  if (Number.isNaN(d.getTime())) return { error: "Enter a valid date and time" };
  const year = d.getUTCFullYear();
  if (year < 2020 || year > 2100) return { error: "Choose a date between 2020 and 2100" };
  return { value: d };
}

// "" -> { value: null }; "0".."365" -> { value: n }; anything else -> { error }.
export function parseDripDays(input) {
  const raw = String(input ?? "").trim();
  if (raw === "") return { value: null };
  if (!/^\d{1,3}$/.test(raw) || parseInt(raw, 10) > 365) return { error: "Use a whole number from 0 to 365" };
  return { value: parseInt(raw, 10) };
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Is each section open to this student right now? Pure, so it can be tested without a database.
//   sections:  [{ dripAfterDays, dripAt, lessonIds: [] }] in course order
//   completed: Set of lesson ids the student has finished
// Returns one { unlocked, unlockAt, byCompletion } per section. `unlockAt` is a Date when the
// section opens by the clock; `byCompletion` is true when it waits for the previous section.
export function sectionAccess({ dripType, sections, enrolledAt, completed, now = new Date() }) {
  return sections.map((s, i) => {
    if (dripType === "ENROLMENT_DATE" && s.dripAfterDays != null) {
      const unlockAt = new Date(new Date(enrolledAt).getTime() + s.dripAfterDays * DAY_MS);
      return { unlocked: now >= unlockAt, unlockAt, byCompletion: false };
    }
    if (dripType === "SPECIFIC_DATE" && s.dripAt) {
      const unlockAt = new Date(s.dripAt);
      return { unlocked: now >= unlockAt, unlockAt, byCompletion: false };
    }
    if (dripType === "COMPLETION" && i > 0) {
      const done = sections[i - 1].lessonIds.every((id) => completed.has(id));
      return { unlocked: done, unlockAt: null, byCompletion: !done };
    }
    return { unlocked: true, unlockAt: null, byCompletion: false };
  });
}

// "12 Mar 2027, 6:30 pm" in Indian Standard Time.
export function formatIst(date) {
  return new Date(date)
    .toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
}

// Why a section is closed, in plain words.
export function lockText(access) {
  if (access.unlockAt) return `Opens on ${formatIst(access.unlockAt)} (IST)`;
  if (access.byCompletion) return "Finish the previous section to open this one";
  return "Not open yet";
}
