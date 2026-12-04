import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { COMMENTS_PER_DAY, DEFAULT_SETTINGS } from "@/lib/gamification-meta";
import { getSettings, saveBadge, saveSettings, setCourseEnabled, setLeaderboardVisible } from "@/lib/gamification";
import { DAY, ago, istDay, makeId } from "./seed-tools.js";

// Points, badges and the leaderboard. The settings, switched-on courses and badges go through the app's own functions;
// the points themselves are worked out the way lib/gamification.js pays them as each action happens (one row per
// action, a daily bonus, progress steps every 10% of a course) and written in one go.

// The earnings of finishing lessons, in the order they were finished: the lesson, every further 10% of the course
// (up to 90%) and the course itself once every lesson is done.
function lessonEarnings(finished, catalog) {
  const totals = new Map(catalog.courses.map((c) => [c.id, c.lessonIds.length]));
  const counted = new Map();
  const earnings = [];
  for (const f of finished) {
    const key = `${f.userId}:${f.courseId}`;
    const done = (counted.get(key) ?? 0) + 1;
    counted.set(key, done);
    const total = totals.get(f.courseId);
    earnings.push({ userId: f.userId, action: "LESSON", key: f.lessonId, field: "lessonPoints", at: f.at });
    const before = Math.floor(((done - 1) * 10) / total);
    const after = Math.floor((done * 10) / total);
    for (let step = before + 1; step <= Math.min(after, 9); step++) earnings.push({ userId: f.userId, action: "PROGRESS", key: `${f.courseId}:${step * 10}`, field: "progressPoints", at: f.at });
    if (done >= total) earnings.push({ userId: f.userId, action: "COMPLETION", key: f.courseId, field: "completionPoints", at: f.at });
  }
  return earnings;
}

export async function seedGamification({ creatorId, content, catalog, finished, activity, enrollments, person, now }) {
  const g = content.gamification;
  const saved = await saveSettings(creatorId, { ...DEFAULT_SETTINGS, ...g.settings });
  if (saved.error) throw new Error(`content.js: gamification settings: ${Object.values(saved.fieldErrors ?? {}).join(", ") || saved.error}`);
  await setLeaderboardVisible(creatorId, g.settings?.showLeaderboard ?? true);
  // Switched on before anything in the demo happened, so all of it counts.
  const enabledAt = ago(now, (content.sales.overDays + 7) * DAY);
  for (const course of catalog.courses.filter((c) => c.status === "PUBLISHED")) await setCourseEnabled(creatorId, course.id, true, enabledAt);
  const settings = await getSettings(creatorId);

  // Only students of a switched-on course take part.
  const takesPart = new Set(enrollments.map((e) => e.userId));
  const earnings = lessonEarnings(finished, catalog);
  for (const like of activity.likes) earnings.push({ userId: like.userId, action: "LIKE", key: like.postId, field: "likePoints", at: like.at });
  const commentsPerDay = new Map();
  for (const c of [...activity.comments].sort((a, b) => a.at - b.at)) {
    const day = `${c.userId}:${istDay(c.at)}`;
    const count = (commentsPerDay.get(day) ?? 0) + 1;
    commentsPerDay.set(day, count);
    if (count <= COMMENTS_PER_DAY) earnings.push({ userId: c.userId, action: "COMMENT", key: c.commentId, field: "commentPoints", at: c.at });
  }

  // One row per action, plus the daily bonus for the first action of each day.
  const rows = new Map();
  const add = (userId, action, key, points, at) => {
    const id = `${userId}:${action}:${key}`;
    if (!rows.has(id)) rows.set(id, { id: makeId(), creatorId, userId, action, dedupeKey: key, points, createdAt: at });
  };
  for (const e of earnings.filter((e) => takesPart.has(e.userId)).sort((a, b) => a.at - b.at)) {
    add(e.userId, e.action, e.key, settings[e.field], e.at);
    add(e.userId, "DAILY", istDay(e.at), settings.dailyPoints, e.at);
  }
  // Points the creator added by hand.
  for (const m of g.manualPoints ?? []) add(person(m.student, "content.js: manualPoints"), "MANUAL", randomUUID(), m.points, ago(now, DAY));
  if (rows.size) await db.pointEvent.createMany({ data: [...rows.values()] });

  // Saving a badge also gives it to everyone who already has enough points.
  for (const badge of g.badges ?? []) {
    const result = await saveBadge(creatorId, badge);
    if (result.error) throw new Error(`content.js: badge "${badge.name}": ${Object.values(result.fieldErrors ?? {}).join(", ") || result.error}`);
  }
}
