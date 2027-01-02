import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => {
  const requireCreator = vi.fn();
  return { requireCreator, requireModule: vi.fn((_key, path) => requireCreator(path)), requireOwner: vi.fn((path) => requireCreator(path)) };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { fromWeek, pagePayload, toWeek, weekError } from "@/lib/hashcal-meta";
import { addQuestion, createPage, updatePage } from "@/app/dashboard/bookings/page-actions";
import { makeCreator, resetDb } from "../helpers/factory";

const answer = (status, body) => new Response(JSON.stringify(body), { status });
const HOURS = [{ dayOfWeek: 1, startTime: "09:00", endTime: "18:00" }];
const VALUES = { title: "Call", slug: "call", duration: 30, locationType: "google_meet", timezone: "Asia/Kolkata", availability: HOURS };

let creator;
beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  ({ creator } = await makeCreator());
  await db.hashcalAccount.create({ data: { creatorId: creator.id, apiKeyEnc: encrypt(`hc_live_${"c".repeat(43)}`), userId: "u", username: "asha", name: "Asha", last4: "cccc" } });
  requireCreator.mockResolvedValue({ creator });
  vi.stubGlobal("fetch", vi.fn(async () => answer(200, { bookingPage: { id: "p1" }, zoomConnected: false })));
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => db.$disconnect());

const calls = () => fetch.mock.calls.map(([url, o]) => ({ method: o.method, path: new URL(url).pathname, body: o.body && JSON.parse(o.body) }));

describe("what is sent to HashCal", () => {
  it("never sends what is managed in HashCal", () => {
    const body = pagePayload({ title: "Call", teamMemberIds: ["m1"], price: "500", pricingType: "paid", aiValidationEnabled: true, metaPixelId: "1", organizationId: "o" }, {});
    expect(Object.keys(body)).toEqual(["title"]);
  });

  it("sends the description only when it changed", () => {
    const original = { description: '<p style="color:red">Hi</p>' };
    expect(pagePayload({ description: original.description }, original)).not.toHaveProperty("description");
    expect(pagePayload({ description: "<p>New</p>" }, original).description).toBe("<p>New</p>");
    expect(pagePayload({ description: "" }, { description: null })).not.toHaveProperty("description");
  });

  it("keeps two windows on one day and refuses overlaps", () => {
    const rows = [{ dayOfWeek: 1, startTime: "09:00", endTime: "12:00" }, { dayOfWeek: 1, startTime: "14:00", endTime: "18:00" }];
    expect(fromWeek(toWeek(rows))).toEqual(rows);
    expect(weekError(toWeek(rows))).toBeNull();
    expect(weekError(toWeek([rows[0], { dayOfWeek: 1, startTime: "11:00", endTime: "13:00" }]))).toBe("Monday has overlapping times.");
    expect(weekError(toWeek([{ dayOfWeek: 2, startTime: "13:00", endTime: "12:00" }]))).toBe("Tuesday: the end time must be after the start time.");
  });
});

describe("page actions", () => {
  it("creates a page with its hours", async () => {
    expect(await createPage(VALUES)).toEqual({ ok: true, id: "p1" });
    expect(calls()).toEqual([{ method: "POST", path: "/api/v1/booking-pages", body: expect.objectContaining({ title: "Call", slug: "call", availability: HOURS }) }]);
  });

  it("needs at least one time window on a new page", async () => {
    const res = await createPage({ ...VALUES, availability: [] });
    expect(res.fieldErrors.availability).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses Zoom when Zoom is not connected in HashCal", async () => {
    const res = await createPage({ ...VALUES, locationType: "zoom" });
    expect(res.fieldErrors.locationType).toBe("Connect Zoom in HashCal first.");
    expect(calls().some((c) => c.method === "POST")).toBe(false);
  });

  it("saves a page set to Auto without asking about Zoom", async () => {
    const auto = { ...VALUES, locationType: "auto" };
    expect(await createPage(auto)).toEqual({ ok: true, id: "p1" });
    expect(await updatePage("p1", auto, { locationType: "auto" })).toEqual({ ok: true });
    expect(calls().map((c) => c.path)).not.toContain("/api/v1/integration/me");
    expect(calls()[0].body.locationType).toBe("auto");
  });

  it("puts a taken link on the link field", async () => {
    fetch.mockResolvedValue(answer(409, { error: "You already have a page with this slug" }));
    const res = await createPage(VALUES);
    expect(res.fieldErrors.slug).toBe("You already have a page with this slug");
  });

  it("saves the page, then the hours, and leaves the link alone", async () => {
    expect(await updatePage("p1", VALUES, { locationType: "google_meet" })).toEqual({ ok: true });
    expect(calls().map((c) => `${c.method} ${c.path}`)).toEqual(["PATCH /api/v1/booking-pages/p1", "PUT /api/v1/booking-pages/p1/availability"]);
    expect(calls()[0].body).not.toHaveProperty("slug");
  });

  it("needs choices on a dropdown question", async () => {
    const res = await addQuestion("p1", { label: "Class", type: "dropdown", options: [" "] });
    expect(res.error).toBe("Add at least one choice.");
    expect(fetch).not.toHaveBeenCalled();
  });
});
