import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// An academy has one school. Only the owner (ACADEMY_OWNER_EMAIL) may set it up, once; everyone else
// who signs up is a student.

const state = vi.hoisted(() => ({ academy: true, authUser: null }));
vi.mock("@/lib/site", async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, site: { ...original.site, school: { slug: "the-school" } }, isAcademy: () => state.academy };
});
vi.mock("next/server", async (original) => ({ ...(await original()), connection: async () => {} }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.authUser } }) } }),
}));
vi.mock("@/lib/storage", () => ({ readImage: async () => ({ empty: true }), uploadPublicImage: vi.fn() }));
const sent = vi.hoisted(() => []);
vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal()),
  sendEmail: vi.fn(async (mail) => {
    sent.push(mail);
    return { ok: true };
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { generateLink: async () => ({ data: { properties: { email_otp: "123456" } }, error: null }) } },
  }),
}));

import { db } from "@/lib/db";
import { asksForPayoutDetails, canCreateSchool } from "@/lib/academy";
import { resetDemo } from "@/lib/demo/reset";
import { homeForVisitor, requireCreator } from "@/lib/auth";
import { createCreatorProfile } from "@/app/onboarding/actions";
import { ensureAcademySchool } from "@/lib/academy";
import { requestLoginCode } from "@/lib/login-code";
import { site } from "@/lib/site";
import { makeCreator, resetDb } from "../helpers/factory.js";

const OWNER = "owner@school.example.test";

beforeEach(async () => {
  await resetDb();
  state.academy = true;
  state.authUser = null;
  process.env.ACADEMY_OWNER_EMAIL = OWNER;
});
afterAll(() => db.$disconnect());

async function signIn(email) {
  const user = await db.user.create({ data: { id: randomUUID(), email, name: "Someone" } });
  state.authUser = { id: user.id, email, user_metadata: {} };
  return user;
}

const form = (fields) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe("who may create the academy's school", () => {
  it("only the owner, with case and spaces ignored, while there is no school", async () => {
    expect(await canCreateSchool(" Owner@School.example.test ")).toBe(true);
    expect(await canCreateSchool("student@example.test")).toBe(false);
    await makeCreator();
    expect(await canCreateSchool(OWNER)).toBe(false);
  });

  it("anyone on the marketplace", async () => {
    state.academy = false;
    await makeCreator();
    expect(await canCreateSchool("student@example.test")).toBe(true);
  });

  it("no one when the owner email is not set", async () => {
    delete process.env.ACADEMY_OWNER_EMAIL;
    expect(await canCreateSchool("")).toBe(false);
  });
});

describe("academy sign-in routing", () => {
  it("sends a signed-in student without a school to My courses, not creator setup", async () => {
    await signIn("student@example.test");
    await expect(requireCreator("/dashboard")).rejects.toThrow("NEXT_REDIRECT /learn");
  });

  it("the owner's first sign-in sets up the school from the customer folder: no setup form", async () => {
    const owner = await signIn(OWNER);
    const { creator, member } = await requireCreator("/dashboard");
    expect(member).toBeNull();
    expect(creator).toMatchObject({ userId: owner.id, slug: "the-school", displayName: site.name });
    expect((await db.user.findUnique({ where: { id: owner.id } })).role).toBe("CREATOR");

    // Later visits use the same school.
    const again = await requireCreator("/dashboard");
    expect(again.creator.id).toBe(creator.id);
    expect(await db.creator.count()).toBe(1);
  });

  it("only the owner gets the school set up, and only once", async () => {
    const student = await signIn("student@example.test");
    expect(await ensureAcademySchool(student)).toBeNull();
    const owner = await signIn(OWNER);
    const first = await ensureAcademySchool(owner);
    const second = await ensureAcademySchool(owner);
    expect(second.id).toBe(first.id);
    expect(await db.creator.count()).toBe(1);
  });

  it("on the marketplace a new creator still goes to setup", async () => {
    state.academy = false;
    await signIn("someone@example.test");
    await expect(requireCreator("/dashboard")).rejects.toThrow("NEXT_REDIRECT /onboarding");
  });

  it("a student cannot create a school", async () => {
    await signIn("student@example.test");
    const result = await createCreatorProfile(null, form({ displayName: "My School", slug: "my-school", bio: "" }));
    expect(result.errors.form).toBe("This academy already has an owner.");
    expect(await db.creator.count()).toBe(0);
  });

  it("the owner creates the school on the academy's own link, whatever was typed", async () => {
    await signIn(OWNER);
    await expect(createCreatorProfile(null, form({ displayName: "My School", slug: "something-else", bio: "" }))).rejects.toThrow(
      "NEXT_REDIRECT /dashboard"
    );
    const [school] = await db.creator.findMany();
    expect(school.slug).toBe("the-school");
  });
});

describe("the owner's first login", () => {
  it("emails the owner a code although they have no account yet", async () => {
    sent.length = 0;
    expect(await requestLoginCode({ email: OWNER, intent: "login", ip: "1.1.1.1" })).toMatchObject({ ok: true });
    expect(sent.map((m) => m.to)).toEqual([OWNER]);
  });

  it("tells an unknown email there is no account, and sends nothing", async () => {
    sent.length = 0;
    expect(await requestLoginCode({ email: "stranger@example.test", intent: "login", ip: "1.1.1.1" })).toEqual({ error: "no_account" });
    expect(sent).toEqual([]);
  });

  it("emails a code to someone a school invited to its team, before they have an account", async () => {
    const { creator } = await makeCreator();
    await db.teamMember.create({ data: { creatorId: creator.id, email: "caller@example.test", modules: ["leads"] } });
    sent.length = 0;
    expect(await requestLoginCode({ email: "caller@example.test", intent: "login", ip: "1.1.1.1" })).toMatchObject({ ok: true });
    expect(sent.map((m) => m.to)).toEqual(["caller@example.test"]);
    expect(await requestLoginCode({ email: "other@example.test", intent: "login", ip: "1.1.1.1" })).toEqual({ error: "no_account" });
  });

  it("on the marketplace the academy owner setting means nothing", async () => {
    state.academy = false;
    sent.length = 0;
    await requestLoginCode({ email: OWNER, intent: "login", ip: "1.1.1.1" });
    expect(sent).toEqual([]);
  });
});

describe("an academy's home page is the login page", () => {
  it("someone signed out sees it (homeForVisitor gives no destination)", async () => {
    expect(await homeForVisitor()).toBeNull();
  });

  it("the signed-in owner goes to the dashboard, a student to My courses", async () => {
    await signIn(OWNER);
    expect(await homeForVisitor()).toBe("/dashboard");
    await signIn("student@example.test");
    const offer = await makeCreator();
    await db.enrollment.create({
      data: { userId: state.authUser.id, courseId: (await db.course.create({ data: { creatorId: offer.creator.id, title: "C", slug: "c" } })).id },
    });
    expect(await homeForVisitor()).toBe("/learn");
  });
});

describe("academy leftovers from the marketplace", () => {
  it("a demo school in the database does not lock the owner out", async () => {
    const demo = await makeCreator();
    await db.creator.update({ where: { id: demo.creator.id }, data: { isDemo: true } });
    expect(await canCreateSchool(OWNER)).toBe(true);
  });

  it("the demo reset refuses to run on an academy", async () => {
    await expect(resetDemo()).rejects.toThrow(/academy/i);
    expect(await db.creator.count()).toBe(0);
  });

  it("an academy owner is never asked for payout details", () => {
    expect(asksForPayoutDetails(null)).toBe(false);
    state.academy = false;
    expect(asksForPayoutDetails(null)).toBe(true);
    expect(asksForPayoutDetails({ id: "m1" })).toBe(false);
  });
});
