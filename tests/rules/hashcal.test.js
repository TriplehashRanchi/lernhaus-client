import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { HashcalError, hashcal, hashcalMessage } from "@/lib/hashcal";
import { connectHashcalKey, disconnectHashcalKey, getHashcalAccount, hashcalKey } from "@/lib/hashcal-account";
import { hasModule } from "@/lib/team";
import { makeCreator, resetDb } from "../helpers/factory";

const KEY = `hc_live_${"a".repeat(39)}wxyz`;
const ME = { userId: "hc-u1", name: "Asha", username: "asha", calendarConnected: true, zoomConnected: false, bookingBaseUrl: "https://cal.test" };
const answer = (status, body) => new Response(JSON.stringify(body), { status });

let creator;
beforeEach(async () => {
  await resetDb();
  ({ creator } = await makeCreator());
  vi.stubGlobal("fetch", vi.fn(async () => answer(200, ME)));
});
afterEach(() => vi.unstubAllGlobals());

describe("connecting HashCal", () => {
  it("stores a pasted key encrypted and trims quotes and spaces", async () => {
    const res = await connectHashcalKey(creator.id, `  "${KEY}"\n`);
    expect(res.ok).toBe(true);
    expect(res.account).not.toHaveProperty("apiKeyEnc");
    const row = await db.hashcalAccount.findUnique({ where: { creatorId: creator.id } });
    expect(row.apiKeyEnc).not.toContain(KEY);
    expect(row).toMatchObject({ last4: "wxyz", userId: "hc-u1", username: "asha", name: "Asha" });
    expect(await hashcalKey(creator.id)).toBe(KEY);
    expect(fetch.mock.calls[0][0]).toBe("https://calapi.hashboard.in/api/v1/integration/me");
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it("rejects text that is not a key without calling HashCal", async () => {
    const res = await connectHashcalKey(creator.id, "eyJhbGciOi");
    expect(res.fieldErrors.apiKey).toBe("Paste the key that starts with hc_live_");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not store a key HashCal refuses", async () => {
    fetch.mockResolvedValue(answer(401, { error: "Unauthorized" }));
    const res = await connectHashcalKey(creator.id, KEY);
    expect(res.error).toBe("HashCal didn't accept this key. Copy it again from HashCal > Settings > API key.");
    expect(await getHashcalAccount(creator.id)).toBeNull();
  });

  it("removes the stored key on disconnect", async () => {
    await connectHashcalKey(creator.id, KEY);
    await disconnectHashcalKey(creator.id);
    expect(await getHashcalAccount(creator.id)).toBeNull();
    expect(await hashcalKey(creator.id)).toBeNull();
  });
});

describe("HashCal client", () => {
  it("sends no Authorization header without a key", async () => {
    await hashcal("GET", "/api/v1/calendar/availability");
    expect(fetch.mock.calls[0][1].headers).not.toHaveProperty("Authorization");
  });

  it("says what went wrong", async () => {
    expect(hashcalMessage(new HashcalError(401, "Unauthorized"))).toBe("Your HashCal key no longer works. Paste a new one.");
    for (const status of [0, 503]) expect(hashcalMessage(new HashcalError(status, "x"))).toBe("HashCal isn't answering. Try again.");
    expect(hashcalMessage(new HashcalError(409, "You already have a page with this slug"))).toBe("You already have a page with this slug");
  });

  it("turns no answer into status 0", async () => {
    fetch.mockRejectedValue(new Error("down"));
    await expect(hashcal("GET", "/api/v1/bookings", { key: KEY })).rejects.toMatchObject({ status: 0 });
  });
});

it("an Admin member has the bookings module", () => {
  expect(hasModule({ modules: ["*"] }, "bookings")).toBe(true);
  expect(hasModule({ modules: ["workshops"] }, "bookings")).toBe(false);
});
