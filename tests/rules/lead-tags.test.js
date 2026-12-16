import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { leadWhere, schoolTags, tagLeads, untagLeads } from "@/lib/leads";
import { cleanTag, tagColor } from "@/lib/lead-meta";
import { makeCreator, makeUser, resetDb } from "../helpers/factory";

beforeEach(resetDb);

const mk = (creatorId, n, extra = {}) => db.lead.create({ data: { creatorId, email: `t${n}-${Math.random().toString(36).slice(2)}@example.test`, ...extra } });
const tagsOf = async (id) => (await db.lead.findUnique({ where: { id } })).tags;

describe("tag names", () => {
  it("tidies a tag and gives the same one the same colour", () => {
    expect(cleanTag("  Hot   lead ")).toBe("Hot lead");
    expect(cleanTag("x".repeat(80))).toHaveLength(30);
    expect(cleanTag(null)).toBe("");
    expect(tagColor("Hot")).toBe(tagColor("hot"));
  });
});

describe("tagging leads", () => {
  it("adds tags once, keeps the school's spelling and the order", async () => {
    const { creator } = await makeCreator();
    const a = await mk(creator.id, 1);
    expect(await tagsOf(a.id)).toEqual([]); // a new lead has none
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: ["Hot", "hot", " Parent call "] });
    expect(await tagsOf(a.id)).toEqual(["Hot", "Parent call"]);
    const b = await mk(creator.id, 2);
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id, b.id] }, tags: ["HOT", "Paid"] });
    expect(await tagsOf(a.id)).toEqual(["Hot", "Parent call", "Paid"]); // "HOT" is the existing "Hot"
    expect(await tagsOf(b.id)).toEqual(["Hot", "Paid"]);
  });

  it("refuses an empty tag and keeps at most ten per lead", async () => {
    const { creator } = await makeCreator();
    const a = await mk(creator.id, 1);
    expect((await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: ["  ", ""] })).error).toBeTruthy();
    expect((await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: Array.from({ length: 11 }, (_, i) => `t${i}`) })).error).toBeTruthy();
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: Array.from({ length: 10 }, (_, i) => `t${i}`) });
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: ["extra"] });
    const tags = await tagsOf(a.id);
    expect(tags).toHaveLength(10);
    expect(tags).not.toContain("extra");
  });

  it("removes a tag, and lists the school's tags by use", async () => {
    const { creator } = await makeCreator();
    const a = await mk(creator.id, 1);
    const b = await mk(creator.id, 2);
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id, b.id] }, tags: ["Hot"] });
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: ["Paid"] });
    expect(await schoolTags(creator.id)).toEqual([{ tag: "Hot", count: 2 }, { tag: "Paid", count: 1 }]);
    await untagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tag: "Hot" });
    expect(await tagsOf(a.id)).toEqual(["Paid"]);
    expect(await tagsOf(b.id)).toEqual(["Hot"]);
    expect((await untagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tag: " " })).error).toBeTruthy();
  });

  it("finds leads by tag, including every lead matching the filters", async () => {
    const { creator } = await makeCreator();
    const a = await mk(creator.id, 1, { status: "LOST" });
    const b = await mk(creator.id, 2, { status: "NEW" });
    const c = await mk(creator.id, 3, { status: "NEW" });
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id, b.id] }, tags: ["Hot"] });
    const found = await db.lead.findMany({ where: leadWhere(creator.id, { tag: "Hot" }) });
    expect(found.map((l) => l.id).sort()).toEqual([a.id, b.id].sort());
    await tagLeads({ creatorId: creator.id, selection: { filters: { status: "NEW" } }, tags: ["Webinar"] });
    expect(await tagsOf(b.id)).toEqual(["Hot", "Webinar"]);
    expect(await tagsOf(c.id)).toEqual(["Webinar"]);
    expect(await tagsOf(a.id)).toEqual(["Hot"]);
    expect(await db.lead.count({ where: leadWhere(creator.id, { tag: "nothing" }) })).toBe(0);
  });

  it("keeps schools apart and limits a telecaller to their own leads", async () => {
    const one = await makeCreator();
    const two = await makeCreator();
    const caller = await makeUser();
    const mine = await mk(one.creator.id, 1, { assignedUserId: caller.id });
    const notMine = await mk(one.creator.id, 2);
    const foreign = await mk(two.creator.id, 3);
    const res = await tagLeads({ creatorId: one.creator.id, selection: { ids: [mine.id, notMine.id, foreign.id] }, tags: ["Hot"], only: caller.id });
    expect(res.count).toBe(1);
    expect(await tagsOf(mine.id)).toEqual(["Hot"]);
    expect(await tagsOf(notMine.id)).toEqual([]);
    expect(await tagsOf(foreign.id)).toEqual([]);
    expect(await schoolTags(two.creator.id)).toEqual([]);
    expect(await schoolTags(one.creator.id, caller.id)).toEqual([{ tag: "Hot", count: 1 }]);
    expect(await schoolTags(one.creator.id, (await makeUser()).id)).toEqual([]);
  });
});

describe("exporting what is filtered", () => {
  it("exports only the leads matching the filters, or every lead without them", async () => {
    const { leadsCsv } = await import("@/lib/leads");
    const { creator } = await makeCreator();
    const a = await mk(creator.id, 1, { name: "Hot One", status: "NEW" });
    await mk(creator.id, 2, { name: "Cold Two", status: "LOST" });
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: ["Hot"] });
    const rows = (csv) => csv.trim().split("\n").length - 1;
    expect(rows(await leadsCsv(creator.id))).toBe(2);
    const some = await leadsCsv(creator.id, "", { filters: { tag: "Hot" } });
    expect(rows(some)).toBe(1);
    expect(some).toContain("Hot One");
    expect(some).not.toContain("Cold Two");
    expect(rows(await leadsCsv(creator.id, "", { filters: { status: "LOST", q: "cold" } }))).toBe(1);
    expect(rows(await leadsCsv(creator.id, "", { filters: { status: "LOST", q: "hot" } }))).toBe(0);
  });
});

describe("the export's Tags and Assigned to columns", () => {
  it("writes each lead's tags and the name of who has it", async () => {
    const { leadsCsv } = await import("@/lib/leads");
    const { creator, user: owner } = await makeCreator();
    const a = await mk(creator.id, 1, { name: "Asha", assignedUserId: owner.id });
    await mk(creator.id, 2, { name: "Ravi", assignedUserId: (await makeUser()).id });
    await mk(creator.id, 3, { name: "Neha" });
    await tagLeads({ creatorId: creator.id, selection: { ids: [a.id] }, tags: ["Hot", "Parent call"] });
    const csv = await leadsCsv(creator.id);
    expect(csv.split("\n")[0]).toContain('"Status","Assigned to","Tags","Source"');
    const line = (name) => csv.split("\n").find((l) => l.startsWith(`"${name}"`));
    expect(line("Asha")).toContain('"Hot, Parent call"');
    expect(line("Ravi")).toContain("Former member"); // given to someone who is not on the team
    expect(line("Neha")).not.toContain("Former member");
  });
});
