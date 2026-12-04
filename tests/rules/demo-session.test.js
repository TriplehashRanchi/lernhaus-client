import { afterAll, beforeEach, describe, expect, it } from "vitest";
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
