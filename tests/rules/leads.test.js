import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST } from "@/app/api/webhooks/leads/[key]/route";
import { leadKey, leadWhere, leadsCsv, parseLead, replaceLeadKey, saveLead, studentCourses, updateLead } from "@/lib/leads";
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
