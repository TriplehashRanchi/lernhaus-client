import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  adjustPoints,
  getSettings,
  leaderboard,
  leaderboardCsv,
  onComment,
  onCommentRemoved,
  onLessonCompleted,
  onPostLiked,
  periodStart,
  saveBadge,
  saveSettings,
  setCourseEnabled,
  setLeaderboardVisible,
  studentAchievements,
} from "@/lib/gamification";
import { DEFAULT_SETTINGS, shortName } from "@/lib/gamification-meta";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const DAY = 24 * 60 * 60 * 1000;

// A creator with a 20-lesson course, switched on a month ago, and a way to add students.
async function setup({ lessonCount = 20, on = true } = {}) {
  const { creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "c-" + Math.random().toString(36).slice(2, 8), title: "Course", status: "PUBLISHED" } });
  const section = await db.module.create({ data: { courseId: course.id, title: "S", position: 0 } });
  const lessons = [];
  for (let i = 0; i < lessonCount; i++) lessons.push(await db.lesson.create({ data: { moduleId: section.id, title: `L${i}`, position: i } }));
  if (on) await setCourseEnabled(creator.id, course.id, true, new Date(Date.now() - 30 * DAY));
  const student = async (name = "Asha Kumari Rao") => {
    const user = await makeUser();
    await db.user.update({ where: { id: user.id }, data: { name } });
    await db.enrollment.create({ data: { userId: user.id, courseId: course.id } });
    return { ...user, name };
  };
  const finish = async (user, index, now = new Date()) => {
    await db.lessonProgress.upsert({ where: { userId_lessonId: { userId: user.id, lessonId: lessons[index].id } }, create: { userId: user.id, lessonId: lessons[index].id }, update: {} });
    await onLessonCompleted({ userId: user.id, lessonId: lessons[index].id, now });
  };
  const total = async (user) => (await db.pointEvent.aggregate({ where: { creatorId: creator.id, userId: user.id }, _sum: { points: true } }))._sum.points ?? 0;
  const count = (user, action) => db.pointEvent.count({ where: { creatorId: creator.id, userId: user.id, action } });
  const post = () => db.post.create({ data: { creatorId: creator.id, body: "hello" } });
  return { creator, course, lessons, student, finish, total, count, post };
}

describe("earning from lessons", () => {
  it("pays for the lesson, the day, and each further tenth of the course", async () => {
    const t = await setup(); // 20 lessons: every second lesson is another 10%
    const s = await t.student();
    await t.finish(s, 0);
    expect(await t.total(s)).toBe(DEFAULT_SETTINGS.lessonPoints + DEFAULT_SETTINGS.dailyPoints);
    await t.finish(s, 1);
    expect(await t.count(s, "PROGRESS")).toBe(1);
    expect(await t.count(s, "DAILY")).toBe(1);
  });

  it("never pays twice when a lesson is un-marked and marked again", async () => {
    const t = await setup({ lessonCount: 2 });
    const s = await t.student();
    await t.finish(s, 0);
    await t.finish(s, 1);
    const before = await t.total(s);
    await db.lessonProgress.deleteMany({ where: { userId: s.id } });
    await t.finish(s, 0);
    await t.finish(s, 1);
    expect(await t.total(s)).toBe(before);
    expect(await t.count(s, "COMPLETION")).toBe(1);
    expect(await t.count(s, "PROGRESS")).toBe(9); // 10% to 90%
  });

  it("pays nothing for progress made before it was switched on", async () => {
    const t = await setup({ lessonCount: 10, on: false });
    const s = await t.student();
    for (let i = 0; i < 5; i++) await t.finish(s, i);
    expect(await t.total(s)).toBe(0);
    await setCourseEnabled(t.creator.id, t.course.id, true);
    await t.finish(s, 5, new Date(Date.now() + 1000));
    expect(await t.count(s, "LESSON")).toBe(1);
    expect(await t.count(s, "PROGRESS")).toBe(1); // only the step this lesson reached
  });

  it("does not let a raised value pay for something already done", async () => {
    const t = await setup({ lessonCount: 2 });
    const s = await t.student();
    await saveSettings(t.creator.id, { ...DEFAULT_SETTINGS, lessonPoints: 0 });
    await t.finish(s, 0);
    await saveSettings(t.creator.id, { ...DEFAULT_SETTINGS, lessonPoints: 50 });
    await db.lessonProgress.deleteMany({ where: { userId: s.id } });
    await t.finish(s, 0);
    const lesson = await db.pointEvent.findFirst({ where: { userId: s.id, action: "LESSON" } });
    expect(lesson.points).toBe(0);
  });
});

describe("earning in the community", () => {
  it("pays a like once, and comments up to the daily limit", async () => {
    const t = await setup();
    const s = await t.student();
    const post = await t.post();
    await onPostLiked({ userId: s.id, postId: post.id });
    await onPostLiked({ userId: s.id, postId: post.id });
    expect(await t.count(s, "LIKE")).toBe(1);
    for (let i = 0; i < 8; i++) await onComment({ userId: s.id, postId: post.id, commentId: `c${i}` });
    expect(await t.count(s, "COMMENT")).toBe(5);
    await onCommentRemoved({ commentId: "c0" });
    expect(await t.count(s, "COMMENT")).toBe(4);
  });

  it("gives nothing to someone who does not take part", async () => {
    const t = await setup();
    const stranger = await makeUser();
    const post = await t.post();
    await onPostLiked({ userId: stranger.id, postId: post.id });
    expect(await db.pointEvent.count()).toBe(0);
  });
});

describe("badges", () => {
  it("are given automatically at their points, including to those already there", async () => {
    const t = await setup();
    const early = await t.student("Early");
    await t.finish(early, 0); // 15 points
    await saveBadge(t.creator.id, { name: "Bronze", icon: "bronze", threshold: "15" });
    await saveBadge(t.creator.id, { name: "Gold", icon: "gold", threshold: "40" });
    expect(await db.badgeAward.count()).toBe(1);
    await t.finish(early, 1);
    await t.finish(early, 2);
    expect(await db.badgeAward.count({ where: { userId: early.id } })).toBe(2);
  });

  it("need a number of points, and show highest first on the leaderboard", async () => {
    const t = await setup();
    const s = await t.student();
    for (const threshold of ["", "0", "abc"]) {
      expect((await saveBadge(t.creator.id, { name: "x", icon: "bronze", threshold })).fieldErrors).toHaveProperty("threshold");
    }
    await saveBadge(t.creator.id, { name: "Bronze", icon: "bronze", threshold: "1" });
    await saveBadge(t.creator.id, { name: "Silver", icon: "silver", threshold: "10" });
    await t.finish(s, 0);
    expect((await leaderboard({ creatorId: t.creator.id }))[0].badges.map((b) => b.name)).toEqual(["Silver", "Bronze"]);
  });

  it("are given when next looked at, if giving one failed earlier", async () => {
    const t = await setup();
    const s = await t.student();
    await saveBadge(t.creator.id, { name: "Bronze", icon: "bronze", threshold: "10" });
    await t.finish(s, 0);
    await db.badgeAward.deleteMany(); // as if the award had never been written
    const [block] = await studentAchievements({ userId: s.id });
    expect(block.badges[0].earned).toBe(true);
    await db.badgeAward.deleteMany();
    expect((await leaderboard({ creatorId: t.creator.id }))[0].badges.map((b) => b.name)).toEqual(["Bronze"]);
  });

  it("cannot be changed by another creator", async () => {
    const t = await setup();
    const { creator: other } = await makeCreator();
    const s = await t.student();
    await saveBadge(t.creator.id, { name: "Bronze", icon: "bronze", threshold: "5" });
    const badge = await db.badge.findFirst();
    expect(await saveBadge(other.id, { id: badge.id, name: "x", icon: "bronze", threshold: "5" })).toHaveProperty("error");
    expect(await adjustPoints(other.id, s.id, 10)).toHaveProperty("error");
  });
});

describe("the leaderboard", () => {
  it("ranks by points, shares a rank on a tie, and drops a student who lost access", async () => {
    const t = await setup();
    const a = await t.student("Asha");
    const b = await t.student("Bela");
    const c = await t.student("Chetan");
    await adjustPoints(t.creator.id, a.id, 50);
    await adjustPoints(t.creator.id, b.id, 50);
    await adjustPoints(t.creator.id, c.id, 10);
    expect((await leaderboard({ creatorId: t.creator.id })).map((r) => [r.rank, r.name])).toEqual([[1, "Asha"], [1, "Bela"], [3, "Chetan"]]);
    await db.enrollment.deleteMany({ where: { userId: a.id } });
    expect((await leaderboard({ creatorId: t.creator.id })).map((r) => r.name)).toEqual(["Bela", "Chetan"]);
  });

  it("counts only the week or month asked for, on the Indian calendar", async () => {
    // Wednesday 2 December 2026, 10:00 in India.
    const now = new Date("2026-12-02T10:00:00+05:30");
    expect(periodStart("week", now).toISOString()).toBe(new Date("2026-11-30T00:00:00+05:30").toISOString());
    expect(periodStart("month", now).toISOString()).toBe(new Date("2026-12-01T00:00:00+05:30").toISOString());
    const t = await setup();
    const s = await t.student();
    await db.pointEvent.create({ data: { creatorId: t.creator.id, userId: s.id, action: "MANUAL", dedupeKey: "old", points: 100, createdAt: new Date("2026-11-30T12:00:00+05:30") } });
    await db.pointEvent.create({ data: { creatorId: t.creator.id, userId: s.id, action: "MANUAL", dedupeKey: "new", points: 7, createdAt: new Date("2026-12-01T00:30:00+05:30") } });
    expect((await leaderboard({ creatorId: t.creator.id, period: "week", now }))[0].points).toBe(107);
    expect((await leaderboard({ creatorId: t.creator.id, period: "month", now }))[0].points).toBe(7);
  });

  it("never takes a total below zero", async () => {
    const t = await setup();
    const s = await t.student();
    await adjustPoints(t.creator.id, s.id, 10);
    await adjustPoints(t.creator.id, s.id, -50);
    expect(await t.total(s)).toBe(0);
    expect(await adjustPoints(t.creator.id, s.id, -1)).toHaveProperty("error");
  });

  it("makes spreadsheet formulas harmless in the export", () => {
    const csv = leaderboardCsv([{ rank: 1, name: '=HYPERLINK("x")', email: "a@b.com", phone: "+91999", badges: [], points: 1, courses: [] }]);
    expect(csv).toContain('"\'=HYPERLINK(""x"")"');
    expect(csv).toContain('"\'+91999"');
  });
});

describe("what a student sees", () => {
  it("shows first names and initials only, never contact details", async () => {
    const t = await setup();
    const me = await t.student("Asha Kumari Rao");
    const other = await t.student("Ravi Shankar");
    await adjustPoints(t.creator.id, me.id, 5);
    await adjustPoints(t.creator.id, other.id, 9);
    const [block] = await studentAchievements({ userId: me.id });
    expect(block).toMatchObject({ total: 5, rank: 2 });
    expect(block.leaderboard.map((r) => r.name)).toEqual(["Ravi S.", "Asha R."]);
    expect(JSON.stringify(block)).not.toContain("@");
    expect(JSON.stringify(block)).not.toContain("Shankar");
  });

  it("hides the ranking when the creator switched it off", async () => {
    const t = await setup();
    const me = await t.student();
    await adjustPoints(t.creator.id, me.id, 5);
    await setLeaderboardVisible(t.creator.id, false);
    const [block] = await studentAchievements({ userId: me.id });
    expect(block.leaderboard).toBeNull();
    expect(block.rank).toBeNull();
    expect(block.total).toBe(5);
  });

  it("is nothing for a course without gamification", async () => {
    const t = await setup({ on: false });
    const me = await t.student();
    expect(await studentAchievements({ userId: me.id })).toEqual([]);
  });
});

describe("settings", () => {
  it("starts with standard values and refuses bad ones", async () => {
    const t = await setup();
    expect(await getSettings(t.creator.id)).toEqual(DEFAULT_SETTINGS);
    const bad = await saveSettings(t.creator.id, { ...DEFAULT_SETTINGS, pointName: "TOOLONGNAME", pointIcon: "https://evil.test/x.png", likePoints: -1, dailyPoints: "" });
    expect(Object.keys(bad.fieldErrors).sort()).toEqual(["dailyPoints", "likePoints", "pointIcon", "pointName"]);
    expect(await saveSettings(t.creator.id, { ...DEFAULT_SETTINGS, pointIcon: "https://files.example.test/u/badge.png" })).toEqual({ ok: true });
  });

  it("shortens names", () => {
    expect(shortName("Asha")).toBe("Asha");
    expect(shortName("asha kumari rao")).toBe("asha R.");
    expect(shortName("")).toBe("Student");
  });
});
