// The checks every HashCal server action makes before it touches anything. Server only.
import { requireModule } from "@/lib/auth";
import { HashcalError, hashcalMessage } from "@/lib/hashcal";
import { hashcalKey, hashcalOn } from "@/lib/hashcal-account";

export const UNAVAILABLE = { error: "Booking pages are not available here." };

// Ids come from the browser and go into HashCal's address, so only plain ids pass.
export const isId = (value) => /^[A-Za-z0-9_-]+$/.test(String(value ?? ""));

// The school, or null where HashCal is switched off or this is the demo school.
export async function bookingsSchool(path) {
  const { creator } = await requireModule("bookings", path);
  return hashcalOn() && !creator.isDemo ? creator : null;
}

// Runs fn(key) with the school's HashCal key and turns HashCal's refusals into { error }.
export async function withHashcal(path, fn) {
  const creator = await bookingsSchool(path);
  if (!creator) return UNAVAILABLE;
  const key = await hashcalKey(creator.id);
  if (!key) return { error: "Connect HashCal in Settings first." };
  try {
    return await fn(key, creator);
  } catch (error) {
    if (error instanceof HashcalError) return { error: hashcalMessage(error) };
    throw error;
  }
}
