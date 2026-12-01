import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { layoutOf, moveChapterTo, moveSectionTo } from "@/lib/curriculum-moves";
import { saveCourseOrder } from "@/lib/curriculum-order";
import { makeCreator, resetDb } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const list = [
  { id: "A", lessons: [{ id: "a1" }, { id: "a2" }, { id: "a3" }] },
  { id: "B", lessons: [{ id: "b1" }] },
  { id: "C", lessons: [] },
];
const shape = (sections) => sections.map((s) => `${s.id}:${s.lessons.map((l) => l.id).join(",")}`).join(" ");

describe("dragging sections and chapters", () => {
  it("moves a section up or down", () => {
    expect(shape(moveSectionTo(list, "C", "A"))).toBe("C: A:a1,a2,a3 B:b1");
    expect(shape(moveSectionTo(list, "A", "B"))).toBe("B:b1 A:a1,a2,a3 C:");
  });

  it("moves a chapter inside its section", () => {
    expect(shape(moveChapterTo(list, "a1", "a3"))).toBe("A:a2,a3,a1 B:b1 C:");
    expect(shape(moveChapterTo(list, "a3", "a1"))).toBe("A:a3,a1,a2 B:b1 C:");
  });

  it("moves a chapter to another section, above or below the one under it, or into an empty one", () => {
    expect(shape(moveChapterTo(list, "a2", "b1"))).toBe("A:a1,a3 B:a2,b1 C:");
    expect(shape(moveChapterTo(list, "a2", "b1", true))).toBe("A:a1,a3 B:b1,a2 C:");
    expect(shape(moveChapterTo(list, "a2", "C"))).toBe("A:a1,a3 B:b1 C:a2");
  });

  it("leaves the list alone when there is nothing to move, and never changes the one given", () => {
    expect(moveChapterTo(list, "a1", "a1")).toBe(list);
    expect(moveChapterTo(list, "a1", "nowhere")).toBe(list);
    expect(moveSectionTo(list, "A", "A")).toBe(list);
    expect(shape(list)).toBe("A:a1,a2,a3 B:b1 C:");
  });
});

async function setup() {
  const { creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "order-course", title: "Order", status: "PUBLISHED" } });
  const section = (title, position, titles) =>
    db.module.create({ data: { courseId: course.id, title, position, lessons: { create: titles.map((t, i) => ({ title: t, position: i, type: "TEXT" })) } }, include: { lessons: { orderBy: { position: "asc" } } } });
  const one = await section("One", 0, ["a", "b"]);
  const two = await section("Two", 1, ["c"]);
  const read = async () =>
    (await db.module.findMany({ where: { courseId: course.id }, orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" } } } })).map((m) => `${m.title}:${m.lessons.map((l) => l.title).join(",")}`).join(" ");
  const save = (layout, creatorId = creator.id) => saveCourseOrder({ creatorId, courseId: course.id, layout });
  return { creator, course, one, two, read, save, layout: layoutOf([one, two]) };
}

describe("saving the new order", () => {
  it("saves moved sections and chapters, including a chapter in another section", async () => {
    const t = await setup();
    const [a, b] = t.one.lessons;
    const [c] = t.two.lessons;
    expect(await t.save([{ id: t.two.id, lessonIds: [a.id, c.id] }, { id: t.one.id, lessonIds: [b.id] }])).toEqual({ ok: true });
    expect(await t.read()).toBe("Two:a,c One:b");
  });

  it("refuses another creator's course", async () => {
    const t = await setup();
    const other = await makeCreator();
    expect((await t.save(t.layout, other.creator.id)).error).toMatch(/no longer exists/);
  });

  it("refuses a list that misses, repeats or adds anything, and changes nothing", async () => {
    const t = await setup();
    const other = await db.course.create({ data: { creatorId: t.creator.id, slug: "other-course", title: "Other" } });
    const foreign = await db.module.create({ data: { courseId: other.id, title: "F", position: 0, lessons: { create: { title: "f", position: 0, type: "TEXT" } } }, include: { lessons: true } });
    const [a, b] = t.one.lessons;
    const [c] = t.two.lessons;
    const f = foreign.lessons[0];
    const bad = [
      [{ id: t.two.id, lessonIds: [c.id] }], // a section is missing
      [{ id: t.two.id, lessonIds: [c.id, a.id] }, { id: t.one.id, lessonIds: [] }], // a chapter is missing
      [{ id: t.two.id, lessonIds: [c.id, a.id] }, { id: t.one.id, lessonIds: [a.id] }], // one is repeated
      [{ id: t.two.id, lessonIds: [c.id, f.id] }, { id: t.one.id, lessonIds: [a.id] }], // from another course
      [{ id: foreign.id, lessonIds: [c.id] }, { id: t.one.id, lessonIds: [a.id, b.id] }], // another course's section
      "nonsense",
      [{ id: t.one.id }],
    ];
    for (const layout of bad) expect((await t.save(layout)).error, JSON.stringify(layout)).toMatch(/has changed/);
    expect(await t.read()).toBe("One:a,b Two:c");
    expect((await db.lesson.findUnique({ where: { id: f.id } })).moduleId).toBe(foreign.id);
  });
});
