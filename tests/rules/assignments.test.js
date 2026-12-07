import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { courseSubmissions, openSubmission, reviewSubmission, saveAssignment, startAssignment, startAttempt, studentAssignment, submitAttempt } from "@/lib/assignments";
import { CSV_SAMPLE, parseCsv } from "@/lib/assignment-meta";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const single = { id: "q1", type: "single", text: "2 + 2?", marks: 2, options: [{ id: "a", text: "3" }, { id: "b", text: "4", correct: true }] };
const written = { id: "q2", type: "subjective", text: "Why?", marks: 2 };

async function school(settings = {}, questions = [single]) {
  const { creator } = await makeCreator();
  const { courses } = await makeOffer(creator);
  const course = courses[0];
  const section = await db.module.create({ data: { courseId: course.id, title: "Basics", position: 0 } });
  const lesson = await db.lesson.create({ data: { moduleId: section.id, title: "Quiz", position: 0 } });
  const student = await makeUser("asha@example.test");
  await db.enrollment.create({ data: { userId: student.id, courseId: course.id } });
  await startAssignment({ creatorId: creator.id, lessonId: lesson.id });
  const input = { title: "Quiz", passPercent: 50, questions, ...settings };
  expect((await saveAssignment({ creatorId: creator.id, lessonId: lesson.id, input, publish: true })).ok).toBe(true);
  const who = { userId: student.id, lessonId: lesson.id };
  const take = async (answers, now) => {
    expect((await startAttempt(who)).ok).toBe(true);
    const view = await studentAssignment(who);
    expect((await submitAttempt({ userId: student.id, attemptId: view.open.id, answers, now })).ok).toBe(true);
    return studentAssignment(who);
  };
  const done = () => db.lessonProgress.count({ where: { userId: student.id, lessonId: lesson.id } });
  return { creator, course, lesson, student, who, take, done, input };
}

describe("assignments", () => {
  it("marks the answers, completes the lesson and allows no second try", async () => {
    const { who, take, done } = await school();
    expect((await startAttempt(who)).ok).toBe(true);
    // The right answer is not sent while answering.
    expect(JSON.stringify((await studentAssignment(who)).open)).not.toContain("correct");
    const view = await take({ q1: ["b"] });
    expect(view.result).toMatchObject({ status: "PASSED", score: 2, total: 2 });
    expect(view.canStart).toBe(false);
    expect((await startAttempt(who)).error).toBeTruthy();
    expect(await done()).toBe(1);
  });

  it("with must-pass, completes only after a pass and hides the answers until then", async () => {
    const { take, done } = await school({ enforcePass: true });
    const failed = await take({ q1: ["a"] });
    expect(failed.result.status).toBe("FAILED");
    expect(failed.canStart).toBe(true);
    expect(JSON.stringify(failed.result.questions)).not.toContain("correct");
    expect(await done()).toBe(0);
    expect((await take({ q1: ["b"] })).result.status).toBe("PASSED");
    expect(await done()).toBe(1);
  });

  it("ignores answers sent after the time limit", async () => {
    const { take } = await school({ timeLimitMin: 5 });
    const view = await take({ q1: ["b"] }, new Date(Date.now() + 10 * 60 * 1000));
    expect(view.result).toMatchObject({ status: "FAILED", score: 0 });
  });

  it("waits for the creator to mark written answers", async () => {
    const { creator, course, take, done } = await school({ enforcePass: true }, [single, written]);
    expect((await take({ q1: ["b"], q2: "Because" })).result.status).toBe("REVIEW");
    expect(await done()).toBe(0);
    const [row] = (await courseSubmissions({ creatorId: creator.id, courseId: course.id })).rows;
    const other = await makeCreator();
    expect((await openSubmission({ creatorId: other.creator.id, attemptId: row.id })).error).toBeTruthy();
    expect((await reviewSubmission({ creatorId: creator.id, attemptId: row.id, marks: { q2: 9 } })).error).toBeTruthy();
    expect(await reviewSubmission({ creatorId: creator.id, attemptId: row.id, marks: { q2: 1 }, feedback: "Good" })).toMatchObject({ status: "PASSED" });
    expect(await done()).toBe(1);
  });

  it("keeps outsiders and drafts out", async () => {
    const { creator, lesson, who, input } = await school();
    const outsider = await makeUser();
    expect((await studentAssignment({ userId: outsider.id, lessonId: lesson.id })).error).toBeTruthy();
    expect((await startAttempt({ userId: outsider.id, lessonId: lesson.id })).error).toBeTruthy();
    expect((await saveAssignment({ creatorId: "nobody", lessonId: lesson.id, input })).error).toBeTruthy();
    expect((await saveAssignment({ creatorId: creator.id, lessonId: lesson.id, input: { ...input, questions: [] }, publish: true })).error).toBeTruthy();
    await saveAssignment({ creatorId: creator.id, lessonId: lesson.id, input, publish: false });
    expect(await studentAssignment(who)).toMatchObject({ ready: false });
    expect((await startAttempt(who)).error).toBeTruthy();
  });

  it("reads the sample CSV file", () => {
    const { questions } = parseCsv(CSV_SAMPLE);
    expect(questions.map((q) => q.type)).toEqual(["single", "multiple", "subjective"]);
    expect(questions[1].options.filter((o) => o.correct)).toHaveLength(2);
    expect(parseCsv("question\n").error).toBeTruthy();
  });
});
