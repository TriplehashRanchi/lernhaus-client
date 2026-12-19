import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestLoginCode, verifyEmailCode } from "@/lib/login-code";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

// The one-time code Supabase "makes" behind the scenes; only this code signs a client in.
const REAL_OTP = "482910";
const sendEmail = vi.fn(async () => ({ ok: true }));
vi.mock("@/lib/email", () => ({ sendEmail: (...a) => sendEmail(...a), emailConfigured: () => true }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { generateLink: async () => ({ data: { properties: { email_otp: REAL_OTP } }, error: null }) } } }),
}));

// A Supabase client that accepts only the real one-time code.
const client = {
  auth: {
    verifyOtp: async ({ email, token }) =>
      token === REAL_OTP ? { data: { user: { id: "auth-1", email }, session: { access_token: "a", refresh_token: "r" } }, error: null } : { data: {}, error: { message: "bad" } },
  },
};

const REVIEW = "review@triplehash.test";
const saved = {};
beforeEach(async () => {
  await resetDb();
  sendEmail.mockClear();
  saved.email = process.env.REVIEW_ACCOUNT_EMAIL;
  saved.code = process.env.REVIEW_ACCOUNT_CODE;
  process.env.REVIEW_ACCOUNT_EMAIL = REVIEW;
  process.env.REVIEW_ACCOUNT_CODE = "135790";
});
afterEach(() => {
  for (const [k, v] of [["REVIEW_ACCOUNT_EMAIL", saved.email], ["REVIEW_ACCOUNT_CODE", saved.code]]) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("the app-store review account", () => {
  it("sends no email and signs in with the fixed code", async () => {
    await makeUser(REVIEW);
    expect(await requestLoginCode({ email: REVIEW, intent: "login", ip: "1.1.1.1" })).toMatchObject({ ok: true });
    expect(sendEmail).not.toHaveBeenCalled();

    const ok = await verifyEmailCode(client, { email: "Review@Triplehash.test", code: "135 790", ip: "1.1.1.1" });
    expect(ok.ok).toBe(true);
    expect(ok.session.access_token).toBe("a");

    const wrong = await verifyEmailCode(client, { email: REVIEW, code: "135791", ip: "1.1.1.1" });
    expect(wrong.error).toBe("wrong");
  });

  it("does nothing for other emails", async () => {
    const other = await makeUser("someone@example.test");
    expect((await verifyEmailCode(client, { email: other.email, code: "135790", ip: "1.1.1.1" })).error).toBe("wrong");
    expect((await requestLoginCode({ email: "nobody@example.test", intent: "login", ip: "1.1.1.1" })).error).toBe("no_account");
  });

  it("is refused for a school owner, an admin, and an email with no account", async () => {
    const { user } = await makeCreator();
    process.env.REVIEW_ACCOUNT_EMAIL = user.email;
    expect((await verifyEmailCode(client, { email: user.email, code: "135790", ip: "1.1.1.1" })).error).toBe("wrong");

    process.env.REVIEW_ACCOUNT_EMAIL = REVIEW; // no account yet
    expect((await verifyEmailCode(client, { email: REVIEW, code: "135790", ip: "1.1.1.1" })).error).toBe("wrong");
    expect((await requestLoginCode({ email: REVIEW, intent: "login", ip: "1.1.1.1" })).error).toBe("no_account");
  });

  it("is off unless both settings are set, and the code has the right length", async () => {
    await makeUser(REVIEW);
    delete process.env.REVIEW_ACCOUNT_CODE;
    expect((await verifyEmailCode(client, { email: REVIEW, code: "135790", ip: "1.1.1.1" })).error).toBe("wrong");
    process.env.REVIEW_ACCOUNT_CODE = "1234";
    expect((await verifyEmailCode(client, { email: REVIEW, code: "123400", ip: "1.1.1.1" })).error).toBe("wrong");
  });
});
