import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => {
  const requireCreator = vi.fn();
  return { requireCreator, requireModule: vi.fn((_key, path) => requireCreator(path)), requireOwner: vi.fn((path) => requireCreator(path)) };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { db } from "@/lib/db";
import { requireCreator, requireModule } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { canChangeBooking, formatAnswer } from "@/lib/hashcal-meta";
import { cancelBooking, getSlots, rescheduleBooking } from "@/app/dashboard/bookings/actions";
import { makeCreator, resetDb } from "../helpers/factory";

const KEY = `hc_live_${"b".repeat(43)}`;
const answer = (status, body) => new Response(JSON.stringify(body), { status });

let creator;
const signIn = (extra) => requireCreator.mockResolvedValue({ creator: { ...creator, ...extra } });
beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  ({ creator } = await makeCreator());
  await db.hashcalAccount.create({ data: { creatorId: creator.id, apiKeyEnc: encrypt(KEY), userId: "hc-u1", username: "asha", name: "Asha", last4: "bbbb" } });
  signIn();
  vi.stubGlobal("fetch", vi.fn(async () => answer(200, { booking: {} })));
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const sent = () => ({ url: fetch.mock.calls[0][0], ...fetch.mock.calls[0][1], body: fetch.mock.calls[0][1].body && JSON.parse(fetch.mock.calls[0][1].body) });

it("offers no cancel or reschedule on another host's booking or a cancelled one", () => {
  const me = { userId: "hc-u1" };
  expect(canChangeBooking({ userId: "hc-u1", status: "confirmed" }, me)).toBe(true);
  expect(canChangeBooking({ userId: "hc-u2", status: "confirmed" }, me)).toBe(false);
  expect(canChangeBooking({ userId: "hc-u1", status: "cancelled" }, me)).toBe(false);
});

it("shows a ticked list as words", () => {
  expect(formatAnswer('["Maths","Physics"]')).toBe("Maths, Physics");
  expect(formatAnswer("12")).toBe("12");
});

describe("booking actions", () => {
  it("cancels in HashCal with the reason", async () => {
    expect(await cancelBooking({ id: "b1", reason: " Unwell " })).toEqual({ ok: true });
    expect(sent()).toMatchObject({ method: "PATCH", url: "https://calapi.hashboard.in/api/v1/bookings/b1", body: { status: "cancelled", cancelReason: "Unwell" } });
    expect(sent().headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(requireModule).toHaveBeenCalledWith("bookings", "/dashboard/bookings");
  });

  it("reschedules in HashCal", async () => {
    await rescheduleBooking({ id: "b1", start: "2027-01-05T04:30:00.000Z" });
    expect(sent().body).toEqual({ status: "rescheduled", newStartTime: "2027-01-05T04:30:00.000Z" });
  });

  it("asks for free slots without the key", async () => {
    fetch.mockResolvedValue(answer(200, { slots: [{ start: "s" }] }));
    expect(await getSlots({ pageId: "p1", date: "2027-01-05", timezone: "Asia/Kolkata" })).toEqual({ ok: true, slots: [{ start: "s" }] });
    expect(sent().url).toBe("https://calapi.hashboard.in/api/v1/calendar/availability?bookingPageId=p1&date=2027-01-05&timezone=Asia%2FKolkata");
    expect(sent().headers).not.toHaveProperty("Authorization");
  });

  it("says to switch the page on when it is off", async () => {
    fetch.mockResolvedValue(answer(404, { error: "Booking page not found" }));
    expect(await getSlots({ pageId: "p1", date: "2027-01-05", timezone: "Asia/Kolkata" })).toEqual({ error: "Turn this booking page on before rescheduling." });
  });

  it("says to connect the calendar when HashCal has none", async () => {
    fetch.mockResolvedValue(answer(503, { error: "Host calendar not connected" }));
    expect(await getSlots({ pageId: "p1", date: "2027-01-05", timezone: "Asia/Kolkata" })).toEqual({ error: "Connect Google Calendar in HashCal before rescheduling." });
  });

  it("says when the key was revoked", async () => {
    fetch.mockResolvedValue(answer(401, { error: "Unauthorized" }));
    expect(await cancelBooking({ id: "b1" })).toEqual({ error: "Your HashCal key no longer works. Paste a new one." });
  });

  it("does nothing for the demo school", async () => {
    signIn({ isDemo: true });
    expect(await cancelBooking({ id: "b1" })).toEqual({ error: "Booking pages are not available here." });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses an id that is not an id", async () => {
    expect((await cancelBooking({ id: "../booking-pages" })).error).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
});
