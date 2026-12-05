import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addMember, hasModule, listMembers, removeMember, schoolFor, staffRole, updateMember } from "@/lib/team";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

describe("team: modules", () => {
  it("lets the owner use everything, an Admin everything, and a member only their modules", () => {
    expect(hasModule(null, "orders")).toBe(true);
    expect(hasModule({ modules: ["*"] }, "orders")).toBe(true);
    expect(hasModule({ modules: ["courses"] }, "orders")).toBe(false);
    expect(hasModule({ modules: ["courses"] }, "courses")).toBe(true);
  });
});

describe("team: adding people", () => {
  it("stores the email trimmed and lowercase, and the modules in menu order", async () => {
    const { user, creator } = await makeCreator();
    const res = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "  Pat@Example.TEST ", modules: ["orders", "courses"] });
    expect(res.ok).toBe(true);
    expect(res.member.email).toBe("pat@example.test");
    expect(res.member.modules).toEqual(["courses", "orders"]);
    const admin = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "sam@example.test", modules: ["*", "orders"] });
    expect(admin.member.modules).toEqual(["*"]);
  });

  it("refuses bad or taken emails and empty or unknown modules", async () => {
    const { user, creator } = await makeCreator();
    const other = await makeCreator();
    const add = (email, modules = ["courses"]) => addMember({ creatorId: creator.id, ownerEmail: user.email, email, modules });
    expect((await add("not-an-email")).error).toBeTruthy();
    expect((await add(user.email.toUpperCase())).error).toMatch(/your own/);
    expect((await add(other.user.email)).error).toMatch(/own school/);
    expect((await add("a@example.test", [])).error).toBeTruthy();
    expect((await add("a@example.test", ["payouts"])).error).toBeTruthy();
    process.env.ADMIN_EMAILS = "boss@example.test";
    expect((await add("boss@example.test")).error).toBeTruthy();
    delete process.env.ADMIN_EMAILS;
    expect((await add("a@example.test")).ok).toBe(true);
    expect((await add("A@example.test")).error).toMatch(/already on your team/);
    const elsewhere = await addMember({ creatorId: other.creator.id, ownerEmail: other.user.email, email: "a@example.test", modules: ["*"] });
    expect(elsewhere.error).toMatch(/another school/);
  });

  it("changes and removes members only within the owner's own school", async () => {
    const { user, creator } = await makeCreator();
    const other = await makeCreator();
    const { member } = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "pat@example.test", modules: ["courses"] });
    expect((await updateMember({ creatorId: other.creator.id, id: member.id, modules: ["*"] })).error).toBeTruthy();
    expect((await updateMember({ creatorId: creator.id, id: member.id, modules: ["*"] })).ok).toBe(true);
    expect((await removeMember({ creatorId: other.creator.id, id: member.id })).error).toBeTruthy();
    expect(await listMembers(creator.id)).toHaveLength(1);
    expect((await removeMember({ creatorId: creator.id, id: member.id })).ok).toBe(true);
    expect(await listMembers(creator.id)).toHaveLength(0);
  });
});

describe("team: which school someone runs", () => {
  it("finds the owner's school, ties an invite to the account on first sign-in, and forgets a removed member", async () => {
    const { user, creator } = await makeCreator();
    expect(await schoolFor(user.id, user.email)).toMatchObject({ creator: { id: creator.id }, member: null });

    const { member } = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "pat@example.test", modules: ["courses"] });
    const pat = await makeUser("pat@example.test");
    const found = await schoolFor(pat.id, " Pat@Example.test ");
    expect(found.creator.id).toBe(creator.id);
    expect(found.member.modules).toEqual(["courses"]);
    const row = await db.teamMember.findUnique({ where: { id: member.id } });
    expect(row.userId).toBe(pat.id);
    expect(row.joinedAt).toBeInstanceOf(Date);
    // Later sign-ins find them by account.
    expect((await schoolFor(pat.id, null)).creator.id).toBe(creator.id);

    await removeMember({ creatorId: creator.id, id: member.id });
    expect(await schoolFor(pat.id, pat.email)).toBeNull();
    const stranger = await makeUser();
    expect(await schoolFor(stranger.id, stranger.email)).toBeNull();
  });

  it("gives community standing to the owner and to members who have Community", async () => {
    const { user, creator } = await makeCreator();
    const withCommunity = await makeUser("c@example.test");
    const without = await makeUser("n@example.test");
    const student = await makeUser();
    await addMember({ creatorId: creator.id, ownerEmail: user.email, email: withCommunity.email, modules: ["community"] });
    await addMember({ creatorId: creator.id, ownerEmail: user.email, email: without.email, modules: ["courses"] });
    await schoolFor(withCommunity.id, withCommunity.email);
    await schoolFor(without.id, without.email);
    expect(await staffRole(user.id, creator.id)).toBe("owner");
    expect(await staffRole(withCommunity.id, creator.id)).toBe("member");
    expect(await staffRole(without.id, creator.id)).toBeNull();
    expect(await staffRole(student.id, creator.id)).toBeNull();
    const other = await makeCreator();
    expect(await staffRole(withCommunity.id, other.creator.id)).toBeNull();
  });
});
