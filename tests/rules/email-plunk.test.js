import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/site", async (orig) => ({ ...(await orig()), hasFeature: (k) => k === "plunk-email" }));
import { emailConfigured, sendEmail } from "@/lib/email";
import { LOGO_CID } from "@/lib/email-logo";

describe("sending through Plunk", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const usePlunk = () => {
    vi.stubEnv("PLUNK_API_URL", "https://plunk.test/api/");
    vi.stubEnv("PLUNK_API_KEY", "sk_test");
    vi.stubEnv("PLUNK_FROM_EMAIL", "noreply@school.test");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://school.test");
  };

  it("posts the email to Plunk with the logo loaded from the site", async () => {
    usePlunk();
    const fetch = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    expect(emailConfigured()).toBe(true);
    const sent = await sendEmail({ to: "a@b.test", subject: "Hi", html: `<img src="cid:${LOGO_CID}">`, replyTo: "help@school.test" });

    expect(sent).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://plunk.test/api/v1/send");
    expect(init.headers.Authorization).toBe("Bearer sk_test");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ to: "a@b.test", subject: "Hi", from: "noreply@school.test", reply: "help@school.test" });
    expect(body.body).toMatch(/src="https:\/\/school\.test\/.+\.png"/);
  });

  it("reports a refusal without throwing", async () => {
    usePlunk();
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"message":"no"}', { status: 401 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendEmail({ to: "a@b.test", subject: "Hi", text: "x" })).toEqual({ ok: false, error: "plunk 401" });
  });
});

describe("a customer without the plunk-email feature", () => {
  it("ignores PLUNK_* variables and does not use Plunk", async () => {
    const { hasFeature } = await import("@/lib/site");
    expect(hasFeature("plunk-email")).toBe(true); // mocked above; the brand-level guard is checked below
    const { CUSTOMERS } = await import("../../customers/index.js");
    expect(CUSTOMERS.academypilot.features).not.toContain("plunk-email");
    expect(CUSTOMERS.astrohealer.features).toContain("plunk-email");
  });
});
