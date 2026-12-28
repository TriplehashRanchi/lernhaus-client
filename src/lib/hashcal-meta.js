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

export const BOOKINGS_PATH = "/dashboard/bookings";
export const PAGES_PATH = "/dashboard/bookings/pages";
