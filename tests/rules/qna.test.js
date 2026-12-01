import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addReply, askQuestion, courseQuestions, countUnanswered, getQuestion, listQuestions, questionImages, removeQuestion, removeReply, textToHtml } from "@/lib/qna";
import { QNA_PAGE, qnaDate } from "@/lib/qna-text";
import { makeCreator, makeUser, resetDb } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

// A published course with an open section and one that opens in 30 days; two students of it, and one outsider.
async function setup() {
  const { user: owner, creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "qna-course", title: "QnA", status: "PUBLISHED", dripType: "ENROLMENT_DATE" } });
  const section = (title, position, dripAfterDays) =>
    db.module.create({ data: { courseId: course.id, title, position, dripAfterDays, lessons: { create: [{ title: `${title} chapter`, position: 0, type: "TEXT" }] } }, include: { lessons: true } });
  const open = await section("Open", 0, 0);
  const later = await section("Later", 1, 30);
  const [asker, classmate, outsider] = [await makeUser(), await makeUser(), await makeUser()];
  for (const u of [asker, classmate]) await db.enrollment.create({ data: { userId: u.id, courseId: course.id } });
  const lessonId = open.lessons[0].id;
  const ask = (userId = asker.id, extra = {}) => askQuestion({ userId, lessonId, title: "Which tool do you use?", body: "<p>Please tell.</p>", ...extra });
  return { owner, creator, course, lessonId, lockedId: later.lessons[0].id, asker, classmate, outsider, ask };
}

describe("asking and reading", () => {
  it("lets a student ask, and every student of the course read it", async () => {
    const t = await setup();
    expect((await t.ask()).ok).toBe(true);
    for (const user of [t.asker, t.classmate, t.owner]) {
      const list = await listQuestions({ userId: user.id, lessonId: t.lessonId });
      expect(list.questions).toHaveLength(1);
      expect(list.questions[0]).toMatchObject({ title: "Which tool do you use?", excerpt: "Please tell.", answered: false, replies: 0 });
    }
  });

  it("keeps out people without the course, and locked chapters", async () => {
    const t = await setup();
    const { id } = await t.ask();
    expect((await listQuestions({ userId: t.outsider.id, lessonId: t.lessonId })).error).toBeTruthy();
    expect((await getQuestion({ userId: t.outsider.id, questionId: id })).error).toBeTruthy();
    expect((await t.ask(t.outsider.id)).error).toBeTruthy();
    expect((await listQuestions({ userId: t.asker.id, lessonId: t.lockedId })).error).toBeTruthy();
    expect((await askQuestion({ userId: t.asker.id, lessonId: t.lockedId, title: "x", body: "" })).error).toBeTruthy();
  });

  it("needs a title, limits it, cleans the description and never shows an email", async () => {
    const t = await setup();
    expect((await t.ask(t.asker.id, { title: "   " })).field).toBe("title");
    expect((await t.ask(t.asker.id, { title: "a".repeat(151) })).field).toBe("title");
    expect((await t.ask(t.asker.id, { body: `<p>${"a".repeat(5001)}</p>` })).field).toBe("body");
    expect((await t.ask(t.owner.id)).error).toMatch(/Only students/);
    await db.user.update({ where: { id: t.asker.id }, data: { name: "" } });
    const { id } = await t.ask(t.asker.id, { body: '<p onclick="x()">Hi<script>alert(1)</script></p>' });
    const found = await getQuestion({ userId: t.classmate.id, questionId: id });
    expect(found.question.body).toBe("<p>Hi</p>");
    expect(found.question.author).toEqual({ name: "Student", avatarUrl: null });
    expect(JSON.stringify(found)).not.toContain(t.asker.email);
  });

  it("shows the newest first, a page at a time", async () => {
    const t = await setup();
    for (let i = 0; i < QNA_PAGE + 1; i++) {
      await db.lessonQuestion.create({ data: { lessonId: t.lessonId, userId: t.asker.id, title: `Q${i}`, body: "", createdAt: new Date(2026, 0, 1, 0, i) } });
    }
    const first = await listQuestions({ userId: t.asker.id, lessonId: t.lessonId });
    expect([first.total, first.pages, first.questions.length, first.questions[0].title]).toEqual([11, 2, 10, "Q10"]);
    const last = await listQuestions({ userId: t.asker.id, lessonId: t.lessonId, page: 99 });
    expect(last.questions.map((q) => q.title)).toEqual(["Q0"]);
  });
});

describe("replying", () => {
  it("allows only the creator and the person who asked", async () => {
    const t = await setup();
    const { id } = await t.ask();
    const reply = (userId, body = "<p>Here</p>") => addReply({ userId, questionId: id, body });
    expect((await reply(t.classmate.id)).error).toMatch(/Only the creator/);
    expect((await reply(t.outsider.id)).error).toBeTruthy();
    expect((await reply(t.asker.id)).ok).toBe(true);
    expect((await getQuestion({ userId: t.classmate.id, questionId: id })).canReply).toBe(false);
    expect((await getQuestion({ userId: t.asker.id, questionId: id })).canReply).toBe(true);
  });

  it("counts a question as answered only once the creator replies", async () => {
    const t = await setup();
    const { id } = await t.ask();
    await addReply({ userId: t.asker.id, questionId: id, body: "<p>Anyone?</p>" });
    expect(await countUnanswered(t.creator.id, t.course.id)).toBe(1);
    const mine = await addReply({ userId: t.owner.id, questionId: id, body: "<p>n8n</p>" });
    expect(await countUnanswered(t.creator.id, t.course.id)).toBe(0);
    const found = await getQuestion({ userId: t.asker.id, questionId: id });
    expect(found.replies.map((r) => r.fromCreator)).toEqual([false, true]);
    expect(found.replies[1].author.name).toBe(t.creator.displayName);
    expect(found.me).toBeNull();
    expect((await getQuestion({ userId: t.owner.id, questionId: id })).me.name).toBe(t.creator.displayName);
    expect((await listQuestions({ userId: t.asker.id, lessonId: t.lessonId })).questions[0]).toMatchObject({ answered: true, replies: 2 });
    await removeReply({ userId: t.owner.id, replyId: mine.id });
    expect(await countUnanswered(t.creator.id, t.course.id)).toBe(1);
  });

  it("needs words or a picture", async () => {
    const t = await setup();
    const { id } = await t.ask();
    expect((await addReply({ userId: t.owner.id, questionId: id, body: "<p></p>" })).error).toMatch(/Write a reply/);
    expect((await addReply({ userId: t.owner.id, questionId: id, body: "", imageUrl: "https://files.example.test/u/q.png" })).ok).toBe(true);
  });

  it("turns plain typing into safe text", () => {
    expect(textToHtml("a < b\nnext\n\n<script>")).toBe("<p>a &lt; b<br />next</p><p>&lt;script&gt;</p>");
    expect(textToHtml("   ")).toBe("");
  });
});

describe("removing", () => {
  it("lets people remove their own, and the creator anything", async () => {
    const t = await setup();
    const { id } = await t.ask(t.asker.id, { imageUrl: "https://files.example.test/u/a.png" });
    const answer = await addReply({ userId: t.owner.id, questionId: id, body: "<p>x</p>", imageUrl: "https://files.example.test/u/b.png" });
    expect((await removeQuestion({ userId: t.classmate.id, questionId: id })).error).toBeTruthy();
    expect((await removeReply({ userId: t.asker.id, replyId: answer.id })).error).toBeTruthy();
    expect(await questionImages({ id: t.lessonId })).toHaveLength(2);
    const gone = await removeQuestion({ userId: t.asker.id, questionId: id });
    expect(gone.images).toHaveLength(2);
    expect(await db.lessonReply.count()).toBe(0);

    const other = await t.ask(t.classmate.id);
    expect((await removeQuestion({ userId: t.owner.id, questionId: other.id })).ok).toBe(true);
  });

  it("goes with its chapter", async () => {
    const t = await setup();
    await t.ask();
    await db.lesson.delete({ where: { id: t.lessonId } });
    expect(await db.lessonQuestion.count()).toBe(0);
  });
});

describe("the creator's list", () => {
  it("lists a course's questions with the chapter, and filters the unanswered", async () => {
    const t = await setup();
    const first = await t.ask(t.asker.id, { title: "First" });
    await t.ask(t.classmate.id, { title: "Second" });
    await addReply({ userId: t.owner.id, questionId: first.id, body: "<p>done</p>" });
    const all = await courseQuestions({ creatorId: t.creator.id, courseId: t.course.id });
    expect(all.rows.map((r) => [r.title, r.chapter, r.answered])).toEqual([["Second", "Open chapter", false], ["First", "Open chapter", true]]);
    expect(all.unanswered).toBe(1);
    const open = await courseQuestions({ creatorId: t.creator.id, courseId: t.course.id, filter: "unanswered" });
    expect(open.rows.map((r) => r.title)).toEqual(["Second"]);
    const other = await makeCreator();
    expect((await courseQuestions({ creatorId: other.creator.id, courseId: t.course.id })).error).toBeTruthy();
  });

  it("writes dates the way the screen shows them", () => {
    expect(qnaDate("2026-12-01T08:06:00Z")).toBe("Dec 01, 2026 at 1:36 PM");
  });
});
