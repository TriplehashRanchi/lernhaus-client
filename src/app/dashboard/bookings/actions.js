"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { hashcal, HashcalError } from "@/lib/hashcal";
import { connectHashcalKey, disconnectHashcalKey, hashcalOn } from "@/lib/hashcal-account";
import { isId, UNAVAILABLE, withHashcal } from "@/lib/hashcal-guard";
import { BOOKINGS_PATH as PATH } from "@/lib/hashcal-meta";

const SETTINGS = "/dashboard/settings/hashcal";
const GONE = { error: "This booking no longer exists." };

// Connecting and disconnecting: the school's owner only.
export async function connectHashcal({ apiKey } = {}) {
  const { creator } = await requireOwner(SETTINGS);
  if (!hashcalOn() || creator.isDemo) return UNAVAILABLE;
  const res = await connectHashcalKey(creator.id, apiKey);
  if (res.ok) revalidatePath("/dashboard", "layout");
  return res;
}

export async function disconnectHashcal() {
  const { creator } = await requireOwner(SETTINGS);
  if (!hashcalOn() || creator.isDemo) return UNAVAILABLE;
  await disconnectHashcalKey(creator.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

async function changeBooking(id, body) {
  return withHashcal(PATH, async (key) => {
    if (!isId(id)) return GONE;
    await hashcal("PATCH", `/api/v1/bookings/${id}`, { key, body });
    revalidatePath(PATH);
    return { ok: true };
  });
}

export async function cancelBooking({ id, reason } = {}) {
  return changeBooking(id, { status: "cancelled", cancelReason: String(reason ?? "").trim().slice(0, 500) });
}

export async function rescheduleBooking({ id, start } = {}) {
  return changeBooking(id, { status: "rescheduled", newStartTime: String(start ?? "") });
}

// The times the booking's own host is free on one day.
export async function getSlots({ bookingId, date, timezone } = {}) {
  return withHashcal(PATH, async (key) => {
    if (!isId(bookingId)) return GONE;
    const query = new URLSearchParams({ date: String(date ?? ""), timezone: String(timezone ?? "") });
    try {
      const { slots } = await hashcal("GET", `/api/v1/bookings/${bookingId}/slots?${query}`, { key });
      return { ok: true, slots: slots ?? [] };
    } catch (error) {
      if (error instanceof HashcalError && error.message === "Host calendar not connected") return { error: "Connect Google Calendar in HashCal before rescheduling." };
      throw error;
    }
  });
}
