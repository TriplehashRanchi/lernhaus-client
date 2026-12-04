import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cron/demo-reset/route";
import { resetDemoAction } from "@/app/admin/actions";
import { resetDemo } from "@/lib/demo/reset";
import { requireAdmin } from "@/lib/admin";
import { revalidatePath } from "next/cache";

// The nightly cron and the admin button both call resetDemo(); it is mocked here (demo-reset.test.js covers it).
vi.mock("@/lib/demo/reset", () => ({ resetDemo: vi.fn() }));
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(async () => ({})) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const counts = { creatorId: "c1", courses: 2, students: 5, orders: 7 };
const call = (authorization) => GET(new Request("http://localhost/api/cron/demo-reset", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", "test-secret");
  resetDemo.mockResolvedValue(counts);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("nightly demo reset", () => {
  it("refuses a call without the secret and does not reset", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect(resetDemo).not.toHaveBeenCalled();
  });

  it("resets the demo school when the secret is right", async () => {
    const res = await call("Bearer test-secret");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, ...counts });
    expect(resetDemo).toHaveBeenCalledTimes(1);
  });

  it("answers 500 when the reset fails", async () => {
    resetDemo.mockRejectedValue(new Error("boom"));
    const res = await call("Bearer test-secret");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "failed" });
  });

  it("passes on a content.js mistake, so the owner can fix it", async () => {
    resetDemo.mockRejectedValue(new Error('content.js: lesson title "Intro" is used twice'));
    const res = await call("Bearer test-secret");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'content.js: lesson title "Intro" is used twice' });
  });
});

describe("Reset demo button action", () => {
  it("checks for an admin first, resets, and refreshes /admin", async () => {
    expect(await resetDemoAction()).toEqual({ ok: true, ...counts });
    expect(requireAdmin).toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("does not reset for someone who is not an admin", async () => {
    requireAdmin.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
    await expect(resetDemoAction()).rejects.toThrow();
    expect(resetDemo).not.toHaveBeenCalled();
  });

  it("says so when a reset is already running", async () => {
    resetDemo.mockRejectedValue(new Error("A demo reset is already running"));
    expect(await resetDemoAction()).toEqual({ error: "A demo reset is already running" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("returns a plain error when the reset fails", async () => {
    resetDemo.mockRejectedValue(new Error("db exploded"));
    const res = await resetDemoAction();
    expect(res.error).toMatch(/could not be reset/);
    expect(res.error).not.toMatch(/exploded/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("shows a content.js mistake as it is, so the owner can fix it", async () => {
    resetDemo.mockRejectedValue(new Error('content.js: there is no course "photo-basics"'));
    expect(await resetDemoAction()).toEqual({ error: 'content.js: there is no course "photo-basics"' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
