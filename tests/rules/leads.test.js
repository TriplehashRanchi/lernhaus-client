import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST } from "@/app/api/webhooks/leads/[key]/route";
import { addMember, removeMember, updateMember } from "@/lib/team";
import { assignLeads, assignees, bulkDelete, bulkStatus, istToday, leadAccess, leadKey, leadViewCounts, leadWhere, leadsCsv, logCall, parseFollowUp, parseLead, replaceLeadKey, saveLead, setFollowUp, studentCourses, updateLead } from "@/lib/leads";
import { followUpPreset, whatsappNumber } from "@/lib/lead-meta";
import { makeCreator, makeUser, resetDb } from "../helpers/factory";

beforeEach(resetDb);

const send = (key, body, type = "application/json") =>
  POST(new Request("http://localhost/x", { method: "POST", headers: { "content-type": type }, body: typeof body === "string" ? body : JSON.stringify(body) }), { params: Promise.resolve({ key }) });

describe("reading a lead", () => {
  it("recognises common field names and keeps the rest", () => {
    const { lead } = parseLead({ "Full Name": "Asha Rao", Email: " Asha@Example.TEST ", mobile_number: "+91 98123-45678", course: "Tarot", city: "Pune" });
    expect(lead).toMatchObject({ name: "Asha Rao", email: "asha@example.test", phone: "+919812345678", interest: "Tarot", extra: { city: "Pune" } });
  });

  it("needs a usable email or phone", () => {
    expect(parseLead({ name: "No contact" }).error).toBeTruthy();
    expect(parseLead({ email: "nope", phone: "call me" }).error).toBeTruthy();
    expect(parseLead(null).error).toBeTruthy();
  });
});

describe("saving a lead", () => {
  it("updates the same person and leaves status and notes alone", async () => {
    const { creator } = await makeCreator();
    const first = await saveLead(creator.id, parseLead({ email: "a@example.test", name: "Asha" }).lead);
    await updateLead({ creatorId: creator.id, id: first.id, status: "CONTACTED", notes: "Called" });
    const again = await saveLead(creator.id, parseLead({ email: "a@example.test", phone: "9812345678", message: "Hello" }).lead);
    expect(again).toEqual({ id: first.id, created: false });
    expect(await db.lead.findUnique({ where: { id: first.id } })).toMatchObject({ name: "Asha", phone: "9812345678", message: "Hello", status: "CONTACTED", notes: "Called" });
  });

  it("keeps schools apart", async () => {
    const one = await makeCreator();
    const two = await makeCreator();
    const made = await saveLead(one.creator.id, parseLead({ email: "a@example.test" }).lead);
    expect((await saveLead(two.creator.id, parseLead({ email: "a@example.test" }).lead)).created).toBe(true);
    expect((await updateLead({ creatorId: two.creator.id, id: made.id, status: "LOST" })).error).toBeTruthy();
  });

  it("does not let a cell start a spreadsheet formula", async () => {
    const { creator } = await makeCreator();
    await saveLead(creator.id, parseLead({ email: "a@example.test", name: "=1+1" }).lead);
    expect(await leadsCsv(creator.id)).toContain(`"'=1+1"`);
  });
});

describe("filtering by date", () => {
  it("counts whole days in India, both ends included", async () => {
    const { creator } = await makeCreator();
    for (const [email, at] of [["a@example.test", "2026-12-09T18:29:00Z"], ["b@example.test", "2026-12-09T18:30:00Z"], ["c@example.test", "2026-12-11T18:29:00Z"], ["d@example.test", "2026-12-11T18:30:00Z"]]) {
      await db.lead.create({ data: { creatorId: creator.id, email, createdAt: new Date(at) } });
    }
    const found = await db.lead.findMany({ where: leadWhere(creator.id, { from: "2026-12-10", to: "2026-12-11" }), orderBy: { email: "asc" } });
    expect(found.map((l) => l.email)).toEqual(["b@example.test", "c@example.test"]);
    expect(await db.lead.count({ where: leadWhere(creator.id, { from: "nonsense", to: "2026-13-40" }) })).toBe(4);
  });
});

describe("leads who are already students", () => {
  it("counts only the school's own courses", async () => {
    const one = await makeCreator();
    const two = await makeCreator();
    const student = await makeUser("asha@example.test");
    for (const [creator, title] of [[one.creator, "Tarot"], [two.creator, "Vastu"]]) {
      const course = await db.course.create({ data: { creatorId: creator.id, title, slug: title.toLowerCase() } });
      await db.enrollment.create({ data: { userId: student.id, courseId: course.id } });
    }
    expect(await studentCourses(one.creator.id, ["asha@example.test", null, "new@example.test"])).toEqual(new Map([["asha@example.test", ["Tarot"]]]));
  });
});

describe("the webhook", () => {
  it("accepts JSON and forms at the school's address only", async () => {
    const { creator } = await makeCreator();
    const key = await leadKey(creator.id);
    expect((await send(key, { email: "a@example.test" })).status).toBe(200);
    expect((await send(key, "phone=9812345678&name=Ravi", "application/x-www-form-urlencoded")).status).toBe(200);
    expect((await send("wrong", { email: "b@example.test" })).status).toBe(404);
    expect((await send(key, "not json")).status).toBe(400);
    expect((await send(key, { email: "c@example.test", message: "x".repeat(40_000) })).status).toBe(413);
    expect(await db.lead.count()).toBe(2);
  });

  it("stops the old address once it is replaced", async () => {
    const { creator } = await makeCreator();
    const old = await leadKey(creator.id);
    const fresh = await replaceLeadKey(creator.id);
    expect((await send(old, { email: "a@example.test" })).status).toBe(404);
    expect((await send(fresh, { email: "a@example.test" })).status).toBe(200);
  });
});

describe("calling a lead", () => {
  const lead = async (creatorId, data = {}) => db.lead.create({ data: { creatorId, email: `${Math.random().toString(36).slice(2)}@example.test`, ...data } });
  const soon = (days = 1) => followUpPreset(days);

  it("keeps the call, counts it and moves the status", async () => {
    const { creator } = await makeCreator();
    const l = await lead(creator.id);
    const res = await logCall({ creatorId: creator.id, id: l.id, by: { name: "Priya" }, outcome: "INTERESTED", note: "Wants the batch in January", minutes: "4", followUp: soon(2) });
    expect(res.ok).toBe(true);
    expect(await db.lead.findUnique({ where: { id: l.id } })).toMatchObject({ status: "INTERESTED", callCount: 1 });
    const after = await db.lead.findUnique({ where: { id: l.id } });
    expect(after.lastCalledAt).toBeTruthy();
    expect(after.nextFollowUpAt).toBeTruthy();
    expect(await db.leadCall.findMany({ where: { leadId: l.id } })).toMatchObject([{ outcome: "INTERESTED", byName: "Priya", durationSec: 240, note: "Wants the batch in January" }]);
  });

  it("clears the old follow-up when the call sets none, and never moves a converted lead", async () => {
    const { creator } = await makeCreator();
    const l = await lead(creator.id, { status: "CONVERTED", nextFollowUpAt: new Date(Date.now() + 86400000) });
    await logCall({ creatorId: creator.id, id: l.id, outcome: "NO_ANSWER" });
    expect(await db.lead.findUnique({ where: { id: l.id } })).toMatchObject({ status: "CONVERTED", nextFollowUpAt: null, callCount: 1 });
  });

  it("refuses bad input and other schools' leads", async () => {
    const one = await makeCreator();
    const two = await makeCreator();
    const l = await lead(one.creator.id);
    expect((await logCall({ creatorId: one.creator.id, id: l.id, outcome: "MAYBE" })).error).toBeTruthy();
    expect((await logCall({ creatorId: one.creator.id, id: l.id, outcome: "BUSY", followUp: "2020-01-01T10:00" })).error).toBeTruthy();
    expect((await logCall({ creatorId: one.creator.id, id: l.id, outcome: "BUSY", minutes: "abc" })).error).toBeTruthy();
    expect((await logCall({ creatorId: two.creator.id, id: l.id, outcome: "BUSY" })).error).toBeTruthy();
    expect(await db.leadCall.count()).toBe(0);
  });

  it("sets and clears a follow-up on its own", async () => {
    const { creator } = await makeCreator();
    const l = await lead(creator.id);
    expect((await setFollowUp({ creatorId: creator.id, id: l.id, followUp: soon(1) })).ok).toBe(true);
    expect((await db.lead.findUnique({ where: { id: l.id } })).nextFollowUpAt).toBeTruthy();
    expect((await setFollowUp({ creatorId: creator.id, id: l.id, followUp: null })).ok).toBe(true);
    expect((await db.lead.findUnique({ where: { id: l.id } })).nextFollowUpAt).toBeNull();
  });

  it("lists Today, Overdue and New apart and counts them", async () => {
    const { creator } = await makeCreator();
    const start = new Date(`${istToday()}T00:00:00+05:30`).getTime(); // midnight starting today in India
    const DAY = 86400000;
    const mk = (email, at) => db.lead.create({ data: { creatorId: creator.id, email, callCount: at ? 1 : 0, status: at ? "FOLLOW_UP" : "NEW", nextFollowUpAt: at ? new Date(at) : null } });
    await mk("first-minute@example.test", start);
    await mk("last-minute@example.test", start + DAY - 60000);
    await mk("yesterday@example.test", start - 60000);
    await mk("tomorrow@example.test", start + DAY);
    await mk("fresh@example.test", null);
    const emails = async (view) => (await db.lead.findMany({ where: leadWhere(creator.id, { view }), orderBy: { email: "asc" } })).map((l) => l.email);
    expect(await emails("today")).toEqual(["first-minute@example.test", "last-minute@example.test"]);
    expect(await emails("overdue")).toEqual(["yesterday@example.test"]);
    expect(await emails("new")).toEqual(["fresh@example.test"]);
    expect(await emails("")).toHaveLength(5);
    expect(await leadViewCounts(creator.id)).toEqual({ mine: 0, today: 2, overdue: 1, new: 1 });
  });

  it("reads follow-up times as India time and makes WhatsApp numbers", () => {
    const now = new Date("2026-12-15T07:00:00Z");
    expect(parseFollowUp("2026-12-16T11:00", now).toISOString()).toBe("2026-12-16T05:30:00.000Z");
    expect(parseFollowUp("", now)).toBeNull();
    expect(parseFollowUp("tomorrow", now)).toBeUndefined();
    expect(parseFollowUp("2026-12-14T11:00", now)).toBeUndefined();
    expect(followUpPreset(1, 11, now)).toBe("2026-12-16T11:00");
    expect(whatsappNumber("9812345678")).toBe("919812345678");
    expect(whatsappNumber("+91 98123-45678")).toBe("919812345678");
    expect(whatsappNumber("09812345678")).toBe("919812345678");
  });

  it("adds the calling columns to the export", async () => {
    const { creator } = await makeCreator();
    await lead(creator.id);
    const csv = await leadsCsv(creator.id);
    expect(csv.split("\n")[0]).toContain("Calls");
    expect(csv.split("\n")[0]).toContain("Next follow-up");
  });
});

describe("giving leads to people", () => {
  // A school with an owner and a telecaller (a member who has signed in and may use Leads).
  async function school({ modules = ["leads"], ownLeadsOnly = true } = {}) {
    const { creator, user: owner } = await makeCreator();
    const caller = await makeUser();
    const member = await db.teamMember.create({ data: { creatorId: creator.id, email: caller.email, userId: caller.id, modules, ownLeadsOnly, joinedAt: new Date() } });
    return { creator, owner, caller, member };
  }
  const mk = (creatorId, n, extra = {}) => db.lead.create({ data: { creatorId, email: `l${n}-${Math.random().toString(36).slice(2)}@example.test`, ...extra } });

  it("lists the owner and the members who can use Leads", async () => {
    const { creator, owner, caller } = await school();
    const other = await makeUser();
    await db.teamMember.create({ data: { creatorId: creator.id, email: other.email, userId: other.id, modules: ["offers"], joinedAt: new Date() } });
    await db.teamMember.create({ data: { creatorId: creator.id, email: "pending@example.test", modules: ["leads"] } }); // has not signed in yet
    const people = await assignees(creator.id);
    expect(people.map((p) => p.id).sort()).toEqual([owner.id, caller.id].sort());
    expect(people.find((p) => p.id === caller.id).role).toBe("Telecaller");
  });

  it("gives one lead to a person, keeps a record, and takes it back", async () => {
    const { creator, caller } = await school();
    const l = await mk(creator.id, 1);
    expect(await assignLeads({ creatorId: creator.id, by: "Owner", selection: { ids: [l.id] }, to: caller.id })).toEqual({ ok: true, count: 1 });
    expect((await db.lead.findUnique({ where: { id: l.id } })).assignedUserId).toBe(caller.id);
    await assignLeads({ creatorId: creator.id, by: "Owner", selection: { ids: [l.id] }, to: null });
    expect((await db.lead.findUnique({ where: { id: l.id } })).assignedUserId).toBeNull();
    const log = await db.leadAssignment.findMany({ where: { leadId: l.id }, orderBy: { createdAt: "asc" } });
    expect(log.map((a) => a.toName)).toEqual([expect.any(String), ""]);
    expect(log[0]).toMatchObject({ toUserId: caller.id, byName: "Owner" });
  });

  it("shares leads evenly in turn, and refuses strangers", async () => {
    const { creator, owner, caller } = await school();
    const ids = [];
    for (let i = 0; i < 5; i++) ids.push((await mk(creator.id, i)).id);
    expect((await assignLeads({ creatorId: creator.id, selection: { ids }, evenly: [owner.id, caller.id] })).count).toBe(5);
    const mine = await db.lead.count({ where: { creatorId: creator.id, assignedUserId: owner.id } });
    const theirs = await db.lead.count({ where: { creatorId: creator.id, assignedUserId: caller.id } });
    expect([mine, theirs].sort()).toEqual([2, 3]);
    expect((await assignLeads({ creatorId: creator.id, selection: { ids }, evenly: [owner.id] })).error).toBeTruthy();
    const stranger = await makeUser();
    expect((await assignLeads({ creatorId: creator.id, selection: { ids }, to: stranger.id })).error).toBeTruthy();
  });

  it("covers every lead matching the filters, not only a page, and only this school's", async () => {
    const { creator, caller } = await school();
    const other = await makeCreator();
    for (let i = 0; i < 4; i++) await mk(creator.id, i, { status: "NEW" });
    await mk(creator.id, 9, { status: "LOST" });
    const foreign = await mk(other.creator.id, 1, { status: "NEW" });
    const res = await assignLeads({ creatorId: creator.id, selection: { filters: { status: "NEW" } }, to: caller.id });
    expect(res.count).toBe(4);
    expect(await db.lead.count({ where: { creatorId: creator.id, assignedUserId: caller.id } })).toBe(4);
    expect((await db.lead.findUnique({ where: { id: foreign.id } })).assignedUserId).toBeNull();
    const byId = await assignLeads({ creatorId: creator.id, selection: { ids: [foreign.id] }, to: caller.id });
    expect(byId.error).toBeTruthy(); // another school's lead is not selectable
  });

  it("limits a telecaller to their own leads everywhere", async () => {
    const { creator, owner, caller, member } = await school();
    const mine = await mk(creator.id, 1, { assignedUserId: caller.id });
    const notMine = await mk(creator.id, 2, { assignedUserId: owner.id });
    const nobodys = await mk(creator.id, 3);
    const access = leadAccess({ user: caller, member });
    expect(access).toMatchObject({ only: caller.id, canAssign: false, canManage: false, canDelete: false });
    expect(leadAccess({ user: owner, member: null })).toMatchObject({ only: "", canAssign: true, canManage: true, canDelete: true });
    expect(leadAccess({ user: caller, member: { ...member, modules: ["*"] } })).toMatchObject({ only: "", canAssign: true, canDelete: true });
    expect(leadAccess({ user: caller, member: { ...member, ownLeadsOnly: false } })).toMatchObject({ only: "", canAssign: false, canManage: true, canDelete: false }); // sees every lead, still cannot delete
    const listed = await db.lead.findMany({ where: leadWhere(creator.id, { only: caller.id, assignee: "none" }) });
    expect(listed.map((l) => l.id)).toEqual([mine.id]);
    expect((await updateLead({ creatorId: creator.id, id: notMine.id, status: "LOST", only: caller.id })).error).toBeTruthy();
    expect((await updateLead({ creatorId: creator.id, id: mine.id, status: "LOST", only: caller.id })).ok).toBe(true);
    expect((await logCall({ creatorId: creator.id, id: nobodys.id, outcome: "BUSY", only: caller.id })).error).toBeTruthy();
    expect((await setFollowUp({ creatorId: creator.id, id: notMine.id, followUp: null, only: caller.id })).error).toBeTruthy();
    expect((await bulkStatus({ creatorId: creator.id, selection: { ids: [mine.id, notMine.id, nobodys.id] }, status: "JUNK", only: caller.id })).count).toBe(1);
    expect((await leadsCsv(creator.id, caller.id)).split("\n").length).toBe(2);
  });

  it("filters by person, unassigned and Mine, and counts Mine", async () => {
    const { creator, owner, caller } = await school();
    await mk(creator.id, 1, { assignedUserId: caller.id });
    await mk(creator.id, 2, { assignedUserId: caller.id });
    await mk(creator.id, 3, { assignedUserId: owner.id });
    await mk(creator.id, 4);
    const count = (opts) => db.lead.count({ where: leadWhere(creator.id, opts) });
    expect(await count({ assignee: caller.id })).toBe(2);
    expect(await count({ assignee: "none" })).toBe(1);
    expect(await count({ assignee: "not-a-uuid" })).toBe(4);
    expect(await count({ view: "mine", me: owner.id })).toBe(1);
    expect(await count({ view: "mine" })).toBe(0);
    expect((await leadViewCounts(creator.id, { me: caller.id })).mine).toBe(2);
    expect((await leadViewCounts(creator.id, { me: caller.id, only: caller.id })).new).toBe(2);
  });

  it("changes the status of, and deletes, many leads at once", async () => {
    const { creator } = await school();
    const a = await mk(creator.id, 1);
    const b = await mk(creator.id, 2);
    expect((await bulkStatus({ creatorId: creator.id, selection: { ids: [a.id, b.id] }, status: "LOST" })).count).toBe(2);
    expect((await bulkStatus({ creatorId: creator.id, selection: { ids: [a.id] }, status: "NOPE" })).error).toBeTruthy();
    expect((await bulkDelete({ creatorId: creator.id, selection: { filters: { status: "LOST" } } })).count).toBe(2);
    expect(await db.lead.count()).toBe(0);
  });

  it("hands a member's leads back when they leave, and only keeps own-leads for a non-admin with Leads", async () => {
    const { creator, caller, member } = await school();
    const l = await mk(creator.id, 1, { assignedUserId: caller.id });
    expect((await removeMember({ creatorId: creator.id, id: member.id })).ok).toBe(true);
    expect((await db.lead.findUnique({ where: { id: l.id } })).assignedUserId).toBeNull();

    const added = await addMember({ creatorId: creator.id, ownerEmail: "o@example.test", email: "x@example.test", modules: ["leads"], ownLeadsOnly: true });
    expect(added.member.ownLeadsOnly).toBe(true);
    await updateMember({ creatorId: creator.id, id: added.member.id, modules: ["*"], ownLeadsOnly: true });
    expect((await db.teamMember.findUnique({ where: { id: added.member.id } })).ownLeadsOnly).toBe(false);
    await updateMember({ creatorId: creator.id, id: added.member.id, modules: ["offers"], ownLeadsOnly: true });
    expect((await db.teamMember.findUnique({ where: { id: added.member.id } })).ownLeadsOnly).toBe(false);
  });
});
