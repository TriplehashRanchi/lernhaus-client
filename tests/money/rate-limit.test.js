import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { resetDb } from "../helpers/factory.js";

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("rate limits", () => {
  it("allows up to the limit, then blocks with a wait time", async () => {
    const gate = { key: "checkout:ip:1.2.3.4", max: 3, windowSeconds: 600 };
    for (let i = 0; i < 3; i++) expect((await rateLimit(gate)).ok).toBe(true);

    const blocked = await rateLimit(gate);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(590);
    expect(blocked.retryAfter).toBeLessThanOrEqual(600);
  });

  it("counts each key separately", async () => {
    const base = { max: 1, windowSeconds: 600 };
    expect((await rateLimit({ ...base, key: "a" })).ok).toBe(true);
    expect((await rateLimit({ ...base, key: "b" })).ok).toBe(true);
    expect((await rateLimit({ ...base, key: "a" })).ok).toBe(false);
  });

  it("forgets hits that are older than the window", async () => {
    await db.rateLimitHit.create({ data: { key: "old", createdAt: new Date(Date.now() - 11 * 60 * 1000) } });
    expect((await rateLimit({ key: "old", max: 1, windowSeconds: 600 })).ok).toBe(true);
  });

  it("says how long to wait in plain words", () => {
    expect(waitText(40)).toBe("40 seconds");
    expect(waitText(600)).toBe("10 minutes");
    expect(waitText(3 * 60 * 60)).toBe("3 hours");
  });
});
