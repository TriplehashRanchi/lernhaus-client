import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const as = vi.hoisted(() => ({ academy: true, slug: "" }));
vi.mock("@/lib/site", async (orig) => {
  const real = await orig();
  return { ...real, isAcademy: () => as.academy, site: { ...real.site, get school() { return { slug: as.slug }; } } };
});
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { emailsThisMonth } from "@/lib/email-usage";
import { inviteAffiliate } from "@/lib/affiliates";
import { sendAccessEmail } from "@/lib/purchase-email";
import { makeCreator, makeOffer, makePendingOrder, makeUser, resetDb } from "../helpers/factory";

const send = (extra) => sendEmail({ to: "a@b.test", subject: "Hi", text: "x", ...extra });
const plunkSays = (status) => vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status })));

describe("counting emails sent through Plunk", () => {
  let creator;
  beforeEach(async () => {
    await resetDb();
    ({ creator } = await makeCreator());
    Object.assign(as, { academy: true, slug: creator.slug });
    vi.stubEnv("PLUNK_API_URL", "https://plunk.test");
    vi.stubEnv("PLUNK_API_KEY", "sk_test");
    vi.stubEnv("PLUNK_FROM_EMAIL", "noreply@school.test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("counts every sent email, also when many go out at once, and no refused one", async () => {
    plunkSays(200);
    await Promise.all(Array.from({ length: 12 }, () => send()));
    plunkSays(500);
    expect((await send()).ok).toBe(false);
    expect(await emailsThisMonth(creator.id)).toBe(12);
  });

  it("an email still counts as sent when counting fails", async () => {
    plunkSays(200);
    vi.spyOn(db.creator, "findUnique").mockRejectedValue(new Error("database down"));
    expect(await send()).toEqual({ ok: true });
  });

  it("on the marketplace each school is billed for its own emails, and sign-in codes for nobody", async () => {
    as.academy = false;
    plunkSays(200);
    const { creator: other } = await makeCreator();
    await send({ creatorId: creator.id });
    await send({ creatorId: creator.id });
    await send({ creatorId: other.id });
    await send();
    expect(await emailsThisMonth(creator.id)).toBe(2);
    expect(await emailsThisMonth(other.id)).toBe(1);
    expect(await db.emailUsage.count()).toBe(2);
  });

  it("a purchase receipt and an affiliate invite are billed to the school that sent them", async () => {
    as.academy = false;
    plunkSays(200);
    const { offer } = await makeOffer(creator);
    const order = await makePendingOrder(offer, { email: "buyer@school.test" });
    expect(await sendAccessEmail({ order, offerTitle: offer.title, creatorName: "C" })).toBe(true);
    expect(await emailsThisMonth(creator.id)).toBe(1);
    await inviteAffiliate(creator, { name: "Asha Kumari", email: "asha@school.test" }, { resolveAccount: async () => ({ user: await makeUser("asha@school.test") }) });
    expect(await emailsThisMonth(creator.id)).toBe(2);
  });

  it("shows 0 while the table is missing, but does not hide other database problems", async () => {
    const find = vi.spyOn(db.emailUsage, "findUnique");
    find.mockRejectedValueOnce(Object.assign(new Error("no table"), { code: "P2021" }));
    expect(await emailsThisMonth(creator.id)).toBe(0);
    find.mockRejectedValueOnce(Object.assign(new Error("down"), { code: "P1001" }));
    await expect(emailsThisMonth(creator.id)).rejects.toThrow("down");
  });
});
