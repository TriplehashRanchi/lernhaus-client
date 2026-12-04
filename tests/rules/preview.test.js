import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loadPreview } from "@/lib/learn";
import { makeCreator, resetDb } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

// A course of the creator's with one lesson per named section.
async function course(creator, { status = "DRAFT", dripType = "COMPLETION", sections = ["One", "Two"] } = {}) {
  const c = await db.course.create({ data: { creatorId: creator.id, slug: `p-${status}`, title: "P", status, dripType } });
  for (const [position, title] of sections.entries()) {
    await db.module.create({ data: { courseId: c.id, title, position, lessons: { create: [{ title: `${title} lesson`, position: 0, type: "TEXT" }] } } });
  }
  return c;
}

describe("creator preview of a course", () => {
  it("opens every lesson of the creator's own course, drafts and drip included", async () => {
    const { creator } = await makeCreator();
    const c = await course(creator);
    const data = await loadPreview(creator.id, c.id);
    expect(data.total).toBe(2);
    expect(data.doneCount).toBe(0);
    expect(data.sections.map((s) => s.access.unlocked)).toEqual([true, true]);
    expect(data.flat.every((l) => !l.locked && !l.done)).toBe(true);
    expect(data.next.title).toBe("One lesson");
    expect(data.course.creator.displayName).toBe(creator.displayName);
  });

  it("works for an archived course", async () => {
    const { creator } = await makeCreator();
    const c = await course(creator, { status: "ARCHIVED" });
    expect(await loadPreview(creator.id, c.id)).not.toBeNull();
  });

  it("returns null for another creator's course", async () => {
    const { creator } = await makeCreator();
    const { creator: other } = await makeCreator();
    const c = await course(creator);
    expect(await loadPreview(other.id, c.id)).toBeNull();
  });

  it("returns null for an unknown course id", async () => {
    const { creator } = await makeCreator();
    expect(await loadPreview(creator.id, "nope")).toBeNull();
  });

  it("has no next lesson when the course is empty", async () => {
    const { creator } = await makeCreator();
    const c = await course(creator, { sections: [] });
    const data = await loadPreview(creator.id, c.id);
    expect(data.total).toBe(0);
    expect(data.next).toBeNull();
    expect(data.sections).toEqual([]);
  });
});
