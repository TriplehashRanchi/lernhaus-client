import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { searchSchool } from "@/lib/dashboard-search";
import { resetDb, makeCreator, makeOffer, makePendingOrder, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const labels = (groups) => groups.map((g) => g.label);

async function school() {
  const { creator } = await makeCreator();
  const { offer, courses } = await makeOffer(creator);
  const student = await makeUser("asha@example.test");
  await db.enrollment.create({ data: { userId: student.id, courseId: courses[0].id } });
  await makePendingOrder(offer, { email: "asha@example.test" });
  return { creator, offer, courses };
}

describe("dashboard search", () => {
  it("finds the school's courses, offers, students and orders", async () => {
    const { creator, offer, courses } = await school();
    const byTitle = await searchSchool({ creatorId: creator.id, member: null, query: "course" });
    expect(byTitle[0].items[0].href).toBe(`/dashboard/courses/${courses[0].id}`);
    const byOffer = await searchSchool({ creatorId: creator.id, member: null, query: offer.title });
    expect(labels(byOffer)).toContain("Offers");
    const byEmail = await searchSchool({ creatorId: creator.id, member: null, query: "ASHA@" });
    expect(labels(byEmail)).toEqual(["Students", "Orders"]);
  });

  it("never returns another school's records", async () => {
    await school();
    const other = await makeCreator();
    for (const query of ["course", "offer", "asha"]) {
      expect(await searchSchool({ creatorId: other.creator.id, member: null, query })).toEqual([]);
    }
  });

  it("only searches the modules a team member has", async () => {
    const { creator } = await school();
    expect(labels(await searchSchool({ creatorId: creator.id, member: { modules: ["students"] }, query: "asha" }))).toEqual(["Students"]);
    expect(await searchSchool({ creatorId: creator.id, member: { modules: ["courses"] }, query: "asha" })).toEqual([]);
  });

  it("waits for at least two letters", async () => {
    const { creator } = await school();
    expect(await searchSchool({ creatorId: creator.id, member: null, query: " a " })).toEqual([]);
  });
});
