import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ academy: true }));
vi.mock("@/lib/site", async (importOriginal) => ({ ...(await importOriginal()), isAcademy: () => state.academy }));

// The one-time code Supabase "makes" behind the scenes; only this code signs a client in.
const REAL_OTP = "482910";
const sendEmail = vi.fn(async () => ({ ok: true }));
const createUser = vi.fn(async () => ({ data: { user: { id: randomUUID() } }, error: null }));
vi.mock("@/lib/email", () => ({ sendEmail: (...a) => sendEmail(...a), emailConfigured: () => true }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { createUser: (...a) => createUser(...a), generateLink: async () => ({ data: { properties: { email_otp: REAL_OTP } }, error: null }) } },
  }),
}));

import { db } from "@/lib/db";
import { MAX_WRONG_CODES, requestLoginCode, verifyEmailCode } from "@/lib/login-code";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

// A Supabase client that accepts only the real one-time code.
const client = {
  auth: {
    verifyOtp: async ({ email, token }) =>
      token === REAL_OTP ? { data: { user: { id: "auth-1", email }, session: { access_token: "a", refresh_token: "r" } }, error: null } : { data: {}, error: { message: "bad" } },
  },
};

const REVIEW = "review@triplehash.test";
const CODE = "135790";
const ip = "1.1.1.1";
const signIn = (code = CODE, email = REVIEW) => verifyEmailCode(client, { email, code, ip });
const ask = (email = REVIEW) => requestLoginCode({ email, intent: "login", ip });
const coursesOf = async (email = REVIEW) => (await db.enrollment.findMany({ where: { user: { email } }, select: { courseId: true } })).map((e) => e.courseId).sort();

const KEYS = ["REVIEW_ACCOUNT_EMAIL", "REVIEW_ACCOUNT_CODE", "ACADEMY_OWNER_EMAIL", "ADMIN_EMAILS"];
const saved = {};
beforeEach(async () => {
  await resetDb();
  sendEmail.mockClear();
  createUser.mockClear();
  state.academy = true;
  for (const k of KEYS) saved[k] = process.env[k];
  process.env.REVIEW_ACCOUNT_EMAIL = REVIEW;
  process.env.REVIEW_ACCOUNT_CODE = CODE;
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("the app-store review account", () => {
  it("sends no email and signs in with the fixed code", async () => {
    await makeUser(REVIEW);
    expect(await ask()).toMatchObject({ ok: true });
    expect(sendEmail).not.toHaveBeenCalled();

    const ok = await verifyEmailCode(client, { email: "Review@Triplehash.test", code: "135 790", ip });
    expect(ok.ok).toBe(true);
    expect(ok.session.access_token).toBe("a");
    expect((await signIn("135791")).error).toBe("wrong");
  });

  it("needs no setup: the first right code makes the account and gives every published course", async () => {
    const { creator } = await makeCreator();
    await makeOffer(creator, { courses: 2 });
    const published = (await db.course.findMany({ select: { id: true } })).map((c) => c.id).sort();
    const draft = await db.course.create({ data: { creatorId: creator.id, title: "Draft", slug: "draft", status: "DRAFT" } });

    expect(await ask()).toMatchObject({ ok: true });
    expect((await signIn("111111")).error).toBe("wrong");
    expect(await db.user.count({ where: { email: REVIEW } })).toBe(0); // nothing is made before the right code

    expect((await signIn()).ok).toBe(true);
    expect(await coursesOf()).toEqual(published);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(await db.order.count()).toBe(0); // never counted as a sale

    // A course published later is there the next time, and signing in again repeats nothing.
    await db.course.update({ where: { id: draft.id }, data: { status: "PUBLISHED" } });
    expect((await signIn()).ok).toBe(true);
    expect(await coursesOf()).toEqual([...published, draft.id].sort());
    expect(createUser).toHaveBeenCalledTimes(1);
  });

  it("comes back after a reviewer tests Delete account", async () => {
    expect((await signIn()).ok).toBe(true);
    await db.user.delete({ where: { email: REVIEW } });
    expect((await signIn()).ok).toBe(true);
    expect(await db.user.count({ where: { email: REVIEW } })).toBe(1);
  });

  it("on the marketplace gets only the demo school's courses, never a real creator's", async () => {
    state.academy = false;
    const real = await makeCreator();
    await makeOffer(real.creator);
    const demo = await makeCreator();
    await db.creator.update({ where: { id: demo.creator.id }, data: { isDemo: true } });
    await makeOffer(demo.creator);
    const demoCourses = (await db.course.findMany({ where: { creatorId: demo.creator.id }, select: { id: true } })).map((c) => c.id).sort();

    expect((await signIn()).ok).toBe(true);
    expect(await coursesOf()).toEqual(demoCourses);
  });

  it("locks after too many wrong codes, but only for ten minutes", async () => {
    await makeUser(REVIEW);
    // An old emailed code: the count must not run from it for ever.
    await db.authEmailLog.create({ data: { email: REVIEW, kind: "code", createdAt: new Date(Date.now() - 86_400_000) } });
    for (let i = 0; i < MAX_WRONG_CODES; i++) await signIn("111111");
    expect((await signIn()).error).toBe("locked");
    await db.authEmailLog.updateMany({ where: { kind: "verify_fail" }, data: { createdAt: new Date(Date.now() - 11 * 60_000) } });
    expect((await signIn()).ok).toBe(true);
  });

  it("does nothing for other emails", async () => {
    const other = await makeUser("someone@example.test");
    expect((await signIn(CODE, other.email)).error).toBe("wrong");
    expect((await ask("nobody@example.test")).error).toBe("no_account");
  });

  it("is refused for a school owner, a team member or invite, an admin and the academy's owner", async () => {
    const { user, creator } = await makeCreator();
    process.env.REVIEW_ACCOUNT_EMAIL = user.email;
    expect((await signIn(CODE, user.email)).error).toBe("wrong");

    process.env.REVIEW_ACCOUNT_EMAIL = REVIEW;
    const invite = await db.teamMember.create({ data: { creatorId: creator.id, email: REVIEW, modules: ["*"] } });
    expect((await signIn()).error).toBe("wrong");
    await db.teamMember.delete({ where: { id: invite.id } });

    process.env.ADMIN_EMAILS = REVIEW;
    expect((await signIn()).error).toBe("wrong");
    delete process.env.ADMIN_EMAILS;

    process.env.ACADEMY_OWNER_EMAIL = REVIEW;
    expect((await signIn()).error).toBe("wrong");
    expect(createUser).not.toHaveBeenCalled();
  });

  it("is off unless both settings are set, and the code has the right length", async () => {
    await makeUser(REVIEW);
    delete process.env.REVIEW_ACCOUNT_CODE;
    expect((await signIn()).error).toBe("wrong");
    process.env.REVIEW_ACCOUNT_CODE = "1234";
    expect((await signIn("123400")).error).toBe("wrong");
  });
});
