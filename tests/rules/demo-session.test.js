import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL } from "@/lib/demo/constants";
import { signOutScope } from "@/lib/demo/session";
import { demoCreator } from "@/lib/demo/accounts";
import { resetDb, makeCreator } from "../helpers/factory.js";

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("signOutScope", () => {
  it("signs a demo account out of this browser only", () => {
    expect(signOutScope(DEMO_STUDENT_EMAIL)).toBe("local");
    expect(signOutScope(DEMO_CREATOR_EMAIL)).toBe("local");
    expect(signOutScope("Student-4@DEMO.invalid")).toBe("local");
  });

  it("signs real users out everywhere, as before", () => {
    expect(signOutScope("a@b.com")).toBe("global");
    expect(signOutScope(null)).toBe("global");
    expect(signOutScope(undefined)).toBe("global");
  });
});

describe("demoCreator", () => {
  it("is null while the demo school does not exist", async () => {
    expect(await demoCreator()).toBeNull();
  });

  it("is the creator owned by the demo creator's account", async () => {
    const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator" } });
    const creator = await db.creator.create({ data: { userId: user.id, slug: "demo", displayName: "Demo School" } });
    expect((await demoCreator()).id).toBe(creator.id);
  });

  it("ignores other creators and a demo user who owns no creator", async () => {
    await makeCreator();
    await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator" } });
    expect(await demoCreator()).toBeNull();
  });
});

describe("enterDemo", () => {
  const FAILED = { error: "Could not open the demo. Please try again." };
  const generateLink = vi.fn();
  const verifyOtp = vi.fn();
  const signOut = vi.fn(async () => ({}));

  beforeEach(() => {
    generateLink.mockReset();
    verifyOtp.mockReset();
    signOut.mockClear();
  });

  async function load() {
    vi.resetModules();
    vi.doMock("@/lib/rate-limit", () => ({ clientIp: async () => "203.0.113.7", rateLimit: async () => ({ ok: true }), waitText: () => "" }));
    vi.doMock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ auth: { admin: { generateLink } } }) }));
    vi.doMock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signOut, verifyOtp } }) }));
    vi.doMock("next/navigation", () => ({ redirect: (to) => { throw new Error(`redirect:${to}`); } }));
    return (await import("@/app/demo/actions")).enterDemo;
  }

  it("only accepts creator or student, and never asks Supabase for a link otherwise", async () => {
    await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL } });
    const enterDemo = await load();
    for (const as of ["admin", {}, undefined]) expect(await enterDemo(as)).toEqual(FAILED);
    expect(generateLink).not.toHaveBeenCalled();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("refuses when generateLink answers with a different account than the demo user", async () => {
    await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL } });
    generateLink.mockResolvedValue({
      data: { user: { id: randomUUID(), email: DEMO_CREATOR_EMAIL }, properties: { hashed_token: "tok" } },
      error: null,
    });
    const enterDemo = await load();
    expect(await enterDemo("creator")).toEqual(FAILED);
    expect(generateLink).toHaveBeenCalledOnce();
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("signs in and redirects to the dashboard when the account matches", async () => {
    const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL } });
    generateLink.mockResolvedValue({
      data: { user: { id: user.id, email: DEMO_CREATOR_EMAIL }, properties: { hashed_token: "tok" } },
      error: null,
    });
    verifyOtp.mockResolvedValue({ data: { user: { id: user.id, email: DEMO_CREATOR_EMAIL } }, error: null });
    const enterDemo = await load();
    await expect(enterDemo("creator")).rejects.toThrow("redirect:/dashboard");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "magiclink", token_hash: "tok" });
  });
});
