import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addComment, courseComments, listComments, markComments, openThread, removeComment } from "@/lib/comments";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

// A course with one lesson, its creator, two enrolled students and an outsider.
async function school() {
  const { user: owner, creator } = await makeCreator();
  const { courses } = await makeOffer(creator);
  const course = courses[0];
  const section = await db.module.create({ data: { courseId: course.id, title: "Basics", position: 0 } });
  const lesson = await db.lesson.create({ data: { moduleId: section.id, title: "Welcome", position: 0, type: "TEXT" } });
  const [asha, ben, outsider] = [await makeUser("asha@example.test"), await makeUser("ben@example.test"), await makeUser()];
  for (const student of [asha, ben]) await db.enrollment.create({ data: { userId: student.id, courseId: course.id } });
  return { owner, creator, course, lesson, asha, ben, outsider };
}

const list = (creator, course, extra) => courseComments({ creatorId: creator.id, courseId: course.id, ...extra });

describe("lesson comments", () => {
  it("lets students of the course comment and reply, and nobody else", async () => {
    const { lesson, asha, ben, outsider } = await school();
    const first = await addComment({ userId: asha.id, lessonId: lesson.id, body: "  Loved it " });
    expect(first.ok).toBe(true);
    const reply = await addComment({ userId: ben.id, parentId: first.id, body: "Same" });
    await addComment({ userId: asha.id, parentId: reply.id, body: "Thanks" });
    const seen = await listComments({ userId: ben.id, lessonId: lesson.id });
    expect(seen.comments).toHaveLength(1);
    expect(seen.comments[0].body).toBe("Loved it");
    expect(seen.comments[0].replies.map((r) => r.body)).toEqual(["Same", "Thanks"]);
    expect(JSON.stringify(seen)).not.toContain("asha@example.test");

    expect((await listComments({ userId: outsider.id, lessonId: lesson.id })).error).toBeTruthy();
    expect((await addComment({ userId: outsider.id, lessonId: lesson.id, body: "Hi" })).error).toBeTruthy();
    expect((await addComment({ userId: outsider.id, parentId: first.id, body: "Hi" })).error).toBeTruthy();
    expect((await addComment({ userId: asha.id, lessonId: lesson.id, body: "   " })).error).toBeTruthy();
  });

  it("removes only your own comment, while the creator can remove any", async () => {
    const { owner, lesson, asha, ben } = await school();
    const mine = await addComment({ userId: asha.id, lessonId: lesson.id, body: "Mine" });
    expect((await removeComment({ userId: ben.id, commentId: mine.id })).error).toBeTruthy();
    expect((await removeComment({ userId: owner.id, commentId: mine.id })).ok).toBe(true);
    expect(await db.lessonComment.count()).toBe(0);
  });

  it("tracks read and unread for the creator", async () => {
    const { owner, creator, course, lesson, asha } = await school();
    const made = await addComment({ userId: asha.id, lessonId: lesson.id, body: "A doubt" });
    expect((await list(creator, course)).unread).toBe(1);
    await openThread({ userId: owner.id, commentId: made.id });
    expect((await list(creator, course)).unread).toBe(0);
    await addComment({ userId: asha.id, parentId: made.id, body: "Still stuck" });
    expect((await list(creator, course, { filter: "unread" })).rows).toHaveLength(1);
    await addComment({ userId: owner.id, parentId: made.id, body: "Here is how" });
    expect((await list(creator, course)).unread).toBe(0);
    await markComments({ creatorId: creator.id, courseId: course.id, ids: [made.id], unread: true });
    expect((await list(creator, course)).unread).toBe(1);
    expect((await list(creator, course, { search: "asha" })).rows).toHaveLength(1);
    expect((await list(creator, course, { search: "nobody" })).rows).toHaveLength(0);
    expect((await list(creator, course, { to: "2000-01-01" })).rows).toHaveLength(0);
  });

  it("keeps another school out of the creator's list and markers", async () => {
    const { course, lesson, asha } = await school();
    const made = await addComment({ userId: asha.id, lessonId: lesson.id, body: "Private" });
    const other = await makeCreator();
    expect((await list(other.creator, course)).error).toBeTruthy();
    expect((await openThread({ userId: other.user.id, commentId: made.id })).error).toBeTruthy();
    expect((await openThread({ userId: asha.id, commentId: made.id })).error).toBeTruthy();
    expect((await markComments({ creatorId: other.creator.id, courseId: course.id, ids: [made.id], unread: false })).count).toBe(0);
  });
});
