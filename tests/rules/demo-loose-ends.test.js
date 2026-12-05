import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// The signed-in creator, user and admin are set by each test; page refreshes are ignored and a redirect throws, as in Next.
// The module and owner guards ask the same "who is signed in" as requireCreator, so they follow its mock.
vi.mock("@/lib/auth", () => {
  const requireCreator = vi.fn();
  return { requireCreator, requireModule: vi.fn((_key, path) => requireCreator(path)), requireOwner: vi.fn((path) => requireCreator(path)), requireUser: vi.fn() };
});
vi.mock("@/lib/admin", () => ({ requireAdmin: vi.fn(async () => ({ id: "admin" })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));

import { db } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { requireCreator, requireUser } from "@/lib/auth";
import { saveProfile } from "@/app/dashboard/settings/actions";
import { saveOffer } from "@/app/dashboard/offers/actions";
import { markPayoutPaid, verifyPayoutAccount } from "@/app/admin/actions";
import { createCreatorProfile } from "@/app/onboarding/actions";
import { inviteAffiliate } from "@/lib/affiliates";
import { DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL, sampleStudentEmail } from "@/lib/demo/constants";
import { makeCreator, makeOffer, resetDb } from "../helpers/factory.js";

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
});
afterAll(() => db.$disconnect());

const form = (fields) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

// The demo creator as the reset makes it, signed in.
async function demoCreator() {
  const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator", role: "CREATOR" } });
  const creator = await db.creator.create({ data: { userId: user.id, slug: "academy-demo", displayName: "Demo School", isDemo: true } });
  return { user, creator };
}

// A real creator whose link was taken before "demo" became reserved.
async function creatorOnSlug(slug) {
  const who = await makeCreator();
  const creator = await db.creator.update({ where: { id: who.creator.id }, data: { slug } });
  return { user: who.user, creator };
}

const profile = (slug) => form({ displayName: "Some School", slug, bio: "" });

describe("saving the profile on a reserved link", () => {
  it("lets the demo creator save Settings > Profile with its own link", async () => {
    const me = await demoCreator();
    requireCreator.mockResolvedValue(me);
    expect(await saveProfile(profile("academy-demo"))).toEqual({ ok: true });
    expect(await db.creator.findUnique({ where: { id: me.creator.id } })).toMatchObject({ slug: "academy-demo", displayName: "Some School" });
  });

  it("lets a creator who already had the link demo keep it", async () => {
    const me = await creatorOnSlug("demo");
    requireCreator.mockResolvedValue(me);
    expect(await saveProfile(profile("demo"))).toEqual({ ok: true });
  });

  it("still refuses a change to a reserved link", async () => {
    const me = await demoCreator();
    requireCreator.mockResolvedValue(me);
    const res = await saveProfile(profile("demo"));
    expect(res.fieldErrors.slug).toMatch(/reserved/);
    const other = await makeCreator();
    requireCreator.mockResolvedValue(other);
    expect((await saveProfile(profile("academy-demo"))).fieldErrors.slug).toMatch(/reserved/);
    expect(await db.creator.findUnique({ where: { id: other.creator.id } })).toMatchObject({ slug: other.creator.slug });
  });
});

describe("saving an offer on a reserved link", () => {
  const offerForm = ({ slug, courseId }) =>
    form({ title: "Offer", description: "<p>About it</p>", type: "ONE_TIME", price: "499", slug, successMessage: "", courseIds: JSON.stringify([courseId]) });

  it("saves an existing offer whose link is now reserved, when the link is unchanged", async () => {
    const me = await makeCreator();
    requireCreator.mockResolvedValue(me);
    const { offer, courses } = await makeOffer(me.creator);
    await db.offer.update({ where: { id: offer.id }, data: { slug: "demo" } });
    expect(await saveOffer(offer.id, offerForm({ slug: "demo", courseId: courses[0].id }))).toEqual({ ok: true, id: offer.id });
    expect(await db.offer.findUnique({ where: { id: offer.id } })).toMatchObject({ slug: "demo", priceInr: 49_900 });
  });

  it("still refuses a reserved link for a new offer or a changed one", async () => {
    const me = await makeCreator();
    requireCreator.mockResolvedValue(me);
    const { offer, courses } = await makeOffer(me.creator);
    expect((await saveOffer("", offerForm({ slug: "demo", courseId: courses[0].id }))).fieldErrors.slug).toMatch(/reserved/);
    expect((await saveOffer(offer.id, offerForm({ slug: "academy-demo", courseId: courses[0].id }))).fieldErrors.slug).toMatch(/reserved/);
    expect(await db.offer.count()).toBe(1);
    expect(await db.offer.findUnique({ where: { id: offer.id } })).toMatchObject({ slug: offer.slug });
  });
});

describe("the demo school's payout details", () => {
  async function payoutAccount(creatorId) {
    return db.payoutAccount.create({
      data: { creatorId, legalName: "Demo", panEnc: encrypt("ABCDE1234F"), panLast4: "234F", upiId: "demo@upi", status: "PENDING" },
    });
  }

  it("are never verified", async () => {
    const { creator } = await demoCreator();
    await payoutAccount(creator.id);
    const res = await verifyPayoutAccount(creator.id);
    expect(res.error).toMatch(/demo/i);
    expect(await db.payoutAccount.findUnique({ where: { creatorId: creator.id } })).toMatchObject({ status: "PENDING", verifiedAt: null });
  });

  it("still verify a real creator's details", async () => {
    const { creator } = await makeCreator();
    await payoutAccount(creator.id);
    expect(await verifyPayoutAccount(creator.id)).toEqual({ ok: true });
    expect(await db.payoutAccount.findUnique({ where: { creatorId: creator.id } })).toMatchObject({ status: "VERIFIED" });
  });

  it("a demo payout is never marked paid", async () => {
    const { creator } = await demoCreator();
    const payout = await db.payout.create({ data: { creatorId: creator.id, amountInr: 100_000, destination: "UPI demo@upi" } });
    const res = await markPayoutPaid(payout.id, "UTR12345");
    expect(res.error).toMatch(/demo/i);
    expect(await db.payout.findUnique({ where: { id: payout.id } })).toMatchObject({ status: "REQUESTED", reference: null, paidAt: null });
  });
});

describe("onboarding with a demo account", () => {
  it("sends a demo account back to /demo instead of making it a creator", async () => {
    // During a reset the demo creator row is briefly gone, so the demo account looks like someone new.
    const user = await db.user.create({ data: { id: randomUUID(), email: DEMO_CREATOR_EMAIL, name: "Demo Creator", role: "CREATOR" } });
    requireUser.mockResolvedValue(user);
    await expect(createCreatorProfile(null, form({ displayName: "My School", slug: "my-school", bio: "" }))).rejects.toThrow("NEXT_REDIRECT /demo");
    expect(await db.creator.count()).toBe(0);

    const student = await db.user.create({ data: { id: randomUUID(), email: DEMO_STUDENT_EMAIL, name: "Demo Student" } });
    requireUser.mockResolvedValue(student);
    await expect(createCreatorProfile(null, form({ displayName: "My School", slug: "my-school", bio: "" }))).rejects.toThrow("NEXT_REDIRECT /demo");
    expect(await db.creator.count()).toBe(0);
  });
});

describe("inviting an affiliate", () => {
  it("refuses a demo address", async () => {
    const { creator } = await makeCreator();
    const send = vi.fn(async () => ({ ok: true }));
    const resolveAccount = vi.fn();
    for (const email of [DEMO_STUDENT_EMAIL, sampleStudentEmail(3), "Someone@DEMO.invalid"]) {
      const res = await inviteAffiliate(creator, { name: "Demo Student", email }, { send, resolveAccount });
      expect(res.fieldErrors.email, email).toMatch(/demo/i);
    }
    expect(resolveAccount).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(await db.affiliate.count()).toBe(0);
  });
});
