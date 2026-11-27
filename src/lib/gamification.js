import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { BADGE_COLLECTION, BADGE_NAME_MAX, COMMENTS_PER_DAY, DEFAULT_SETTINGS, POINTS_MAX, POINT_ACTIONS, POINT_ICONS, POINT_NAME_MAX, shortName } from "@/lib/gamification-meta";

// Points, badges and the leaderboard. A creator switches it on course by course; a student earns from
// what they do after that. Every earning is one row with a unique key, so the same action never pays
// twice. Everything takes explicit ids and checks who may do what, so the actions stay thin.

const IST = 5.5 * 60 * 60 * 1000;
const dayKey = (date) => new Date(date.getTime() + IST).toISOString().slice(0, 10);

// When "this week" (from Monday) and "this month" began, on the Indian calendar. null = all time.
export function periodStart(period, now = new Date()) {
  if (period !== "week" && period !== "month") return null;
  const d = new Date(now.getTime() + IST);
  const day = period === "month" ? 1 : d.getUTCDate() - ((d.getUTCDay() + 6) % 7);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day) - IST);
}

// ---------------------------------------------------------------- settings

export async function getSettings(creatorId) {
  const row = await db.gamificationSettings.findUnique({ where: { creatorId } });
  const out = {};
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) out[key] = row?.[key] ?? value;
  return out;
}

// A built-in icon id, or a picture we stored ourselves (never an address from elsewhere).
function validIcon(icon, builtIn) {
  const value = String(icon ?? "");
  if (builtIn.includes(value)) return true;
  const base = String(process.env.R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  return Boolean(base) && value.startsWith(`${base}/`) && value.length < 500;
}

const wholeNumber = (v) => (String(v ?? "").trim() === "" ? NaN : Number(v));
const inRange = (n, max = POINTS_MAX) => Number.isInteger(n) && n >= 0 && n <= max;

export async function saveSettings(creatorId, input) {
  const fieldErrors = {};
  const pointName = String(input?.pointName ?? "").trim();
  if (!pointName) fieldErrors.pointName = "Give your points a name";
  else if (pointName.length > POINT_NAME_MAX) fieldErrors.pointName = `Use at most ${POINT_NAME_MAX} characters`;
  if (!validIcon(input?.pointIcon, POINT_ICONS)) fieldErrors.pointIcon = "Choose an icon";
  const values = {};
  for (const { field } of POINT_ACTIONS) {
    values[field] = wholeNumber(input?.[field]);
    if (!inRange(values[field])) fieldErrors[field] = `0 to ${POINTS_MAX}`;
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  const data = { pointName, pointIcon: input.pointIcon, ...values };
  await db.gamificationSettings.upsert({ where: { creatorId }, create: { creatorId, ...data }, update: data });
  return { ok: true };
}

export async function setLeaderboardVisible(creatorId, visible) {
  await db.gamificationSettings.upsert({ where: { creatorId }, create: { creatorId, showLeaderboard: visible }, update: { showLeaderboard: visible } });
  return { ok: true };
}

export async function listCourses(creatorId) {
  const rows = await db.course.findMany({
    where: { creatorId, status: { not: "ARCHIVED" } },
    orderBy: { title: "asc" },
    select: { id: true, title: true, status: true, gamification: { select: { enabledAt: true } } },
  });
  return rows.map((c) => ({ id: c.id, title: c.title, status: c.status, enabled: Boolean(c.gamification) }));
}

// Switching a course on starts earning from this moment; what was done before does not count.
export async function setCourseEnabled(creatorId, courseId, enabled, now = new Date()) {
  const course = await db.course.findFirst({ where: { id: courseId, creatorId }, select: { id: true } });
  if (!course) return { error: "This course no longer exists." };
  if (enabled) await db.gamificationCourse.createMany({ data: [{ courseId, enabledAt: now }], skipDuplicates: true });
  else await db.gamificationCourse.deleteMany({ where: { courseId } });
  return { ok: true };
}

// ---------------------------------------------------------------- earning

// Whether this student takes part with this creator: enrolled in one of their switched-on courses.
async function takesPart(creatorId, userId, now) {
  const found = await db.enrollment.findFirst({
    where: { userId, course: { creatorId, gamification: { enabledAt: { lte: now } } } },
    select: { id: true },
  });
  return Boolean(found);
}

async function totalPoints(creatorId, userId) {
  const sum = await db.pointEvent.aggregate({ where: { creatorId, userId }, _sum: { points: true } });
  return sum._sum.points ?? 0;
}

// Gives every badge whose points the student has now reached.
async function giveDueBadges(creatorId, userId) {
  const total = await totalPoints(creatorId, userId);
  const due = await db.badge.findMany({ where: { creatorId, threshold: { lte: total } }, select: { id: true } });
  if (due.length) await db.badgeAward.createMany({ data: due.map((b) => ({ badgeId: b.id, userId })), skipDuplicates: true });
}

// Records one earning, unless this action has paid before. A value of 0 is recorded too, so raising it
// later does not pay for something already done.
async function record({ creatorId, userId, action, key, points, now }) {
  const made = await db.pointEvent.createMany({ data: [{ creatorId, userId, action, dedupeKey: key, points, createdAt: now }], skipDuplicates: true });
  return made.count === 1;
}

async function earn(creatorId, userId, earnings, now) {
  const settings = await getSettings(creatorId);
  let any = false;
  for (const { action, key, field } of [...earnings, { action: "DAILY", key: dayKey(now), field: "dailyPoints" }]) {
    if (await record({ creatorId, userId, action, key, points: settings[field], now })) any = true;
  }
  if (any) await giveDueBadges(creatorId, userId);
}

// The hooks below are called after the real action has happened. A problem here is logged and swallowed:
// points must never stop someone finishing a lesson or posting a comment.
const quietly = (name, fn) => async (args) => {
  try {
    await fn(args);
  } catch (error) {
    console.error(`gamification ${name} failed`, error?.message ?? error);
  }
};

export const onLessonCompleted = quietly("lesson", async ({ userId, lessonId, now = new Date() }) => {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { module: { select: { course: { select: { id: true, creatorId: true, gamification: { select: { enabledAt: true } } } } } } },
  });
  const course = lesson?.module.course;
  if (!course?.gamification || course.gamification.enabledAt > now) return;
  if (!(await db.enrollment.findFirst({ where: { userId, courseId: course.id }, select: { id: true } }))) return;

  const [total, done] = await Promise.all([
    db.lesson.count({ where: { module: { courseId: course.id } } }),
    db.lessonProgress.count({ where: { userId, lesson: { module: { courseId: course.id } } } }),
  ]);
  const earnings = [{ action: "LESSON", key: lessonId, field: "lessonPoints" }];
  // Only the steps this lesson took the student past, so earlier progress is not paid for.
  const before = Math.floor((Math.max(done - 1, 0) * 10) / total);
  const after = Math.floor((done * 10) / total);
  for (let step = before + 1; step <= Math.min(after, 9); step++) earnings.push({ action: "PROGRESS", key: `${course.id}:${step * 10}`, field: "progressPoints" });
  if (done >= total) earnings.push({ action: "COMPLETION", key: course.id, field: "completionPoints" });
  await earn(course.creatorId, userId, earnings, now);
});

async function creatorOfPost(postId) {
  return (await db.post.findUnique({ where: { id: postId }, select: { creatorId: true } }))?.creatorId ?? null;
}

export const onPostLiked = quietly("like", async ({ userId, postId, now = new Date() }) => {
  const creatorId = await creatorOfPost(postId);
  if (!creatorId || !(await takesPart(creatorId, userId, now))) return;
  await earn(creatorId, userId, [{ action: "LIKE", key: postId, field: "likePoints" }], now);
});

export const onComment = quietly("comment", async ({ userId, postId, commentId, now = new Date() }) => {
  const creatorId = await creatorOfPost(postId);
  if (!creatorId || !(await takesPart(creatorId, userId, now))) return;
  const startOfDay = new Date(`${dayKey(now)}T00:00:00+05:30`);
  const today = await db.pointEvent.count({ where: { creatorId, userId, action: "COMMENT", createdAt: { gte: startOfDay } } });
  const earnings = today < COMMENTS_PER_DAY ? [{ action: "COMMENT", key: commentId, field: "commentPoints" }] : [];
  await earn(creatorId, userId, earnings, now);
});

// A deleted comment takes its points with it.
export const onCommentRemoved = quietly("comment removal", async ({ commentId }) => {
  await db.pointEvent.deleteMany({ where: { action: "COMMENT", dedupeKey: commentId } });
});

// ---------------------------------------------------------------- the creator's changes

// The creator adds (positive) or removes (negative) points by hand. A total never goes below zero.
export async function adjustPoints(creatorId, userId, amount) {
  const n = wholeNumber(amount);
  if (!Number.isInteger(n) || n === 0 || Math.abs(n) > POINTS_MAX) return { error: `Enter a number from 1 to ${POINTS_MAX}.` };
  const enrolled = await db.enrollment.findFirst({ where: { userId, course: { creatorId } }, select: { id: true } });
  if (!enrolled) return { error: "This person is not your student." };
  const points = n < 0 ? -Math.min(-n, await totalPoints(creatorId, userId)) : n;
  if (points === 0) return { error: "This student has no points to remove." };
  await db.pointEvent.create({ data: { creatorId, userId, action: "MANUAL", dedupeKey: randomUUID(), points } });
  await giveDueBadges(creatorId, userId);
  return { ok: true };
}

// Gives every badge that is due and missing, to everyone with this creator. Run when a badge is saved and
// before badges are shown, so one failed attempt can never leave a student without a badge they earned.
// It only adds, so it is safe to run any number of times.
async function syncBadges(creatorId) {
  const badges = await db.badge.findMany({ where: { creatorId }, select: { id: true, threshold: true } });
  if (badges.length === 0) return;
  const totals = await db.pointEvent.groupBy({ by: ["userId"], where: { creatorId }, _sum: { points: true } });
  const due = badges.flatMap((b) => totals.filter((t) => (t._sum.points ?? 0) >= b.threshold).map((t) => ({ badgeId: b.id, userId: t.userId })));
  if (due.length) await db.badgeAward.createMany({ data: due, skipDuplicates: true });
}

export async function listBadges(creatorId) {
  await syncBadges(creatorId);
  return db.badge.findMany({
    where: { creatorId },
    orderBy: [{ threshold: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, icon: true, threshold: true, _count: { select: { awards: true } } },
  });
}

// Creates a badge, or changes one when `id` is given. Students who already have enough points get it at once.
export async function saveBadge(creatorId, input) {
  const fieldErrors = {};
  const name = String(input?.name ?? "").trim();
  if (!name) fieldErrors.name = "Name the badge";
  else if (name.length > BADGE_NAME_MAX) fieldErrors.name = `Use at most ${BADGE_NAME_MAX} characters`;
  if (!validIcon(input?.icon, BADGE_COLLECTION.map((b) => b.id))) fieldErrors.icon = "Choose an icon";
  const threshold = wholeNumber(input?.threshold);
  if (!(Number.isInteger(threshold) && threshold >= 1 && threshold <= 1_000_000)) fieldErrors.threshold = "Enter a number of 1 or more";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const data = { name, icon: input.icon, threshold };
  const badgeId = String(input?.id ?? "");
  if (badgeId) {
    const done = await db.badge.updateMany({ where: { id: badgeId, creatorId }, data });
    if (!done.count) return { error: "This badge no longer exists." };
  } else {
    if ((await db.badge.count({ where: { creatorId } })) >= 50) return { error: "You can have up to 50 badges." };
    await db.badge.create({ data: { creatorId, ...data } });
  }
  // Students who already have enough points get it at once.
  await syncBadges(creatorId);
  return { ok: true };
}

export async function deleteBadge(creatorId, badgeId) {
  const done = await db.badge.deleteMany({ where: { id: badgeId, creatorId } });
  return done.count ? { ok: true } : { error: "This badge no longer exists." };
}

// ---------------------------------------------------------------- the leaderboard

// Students of the switched-on courses who have points in the period, best first. Someone refunded is no
// longer enrolled, so they drop out. Includes contact details: only the creator may be shown this.
export async function leaderboard({ creatorId, period = "all", now = new Date() }) {
  await syncBadges(creatorId);
  const since = periodStart(period, now);
  const students = { enrollments: { some: { course: { creatorId, gamification: { isNot: null } } } } };
  const sums = await db.pointEvent.groupBy({
    by: ["userId"],
    where: { creatorId, user: students, ...(since ? { createdAt: { gte: since } } : {}) },
    _sum: { points: true },
  });
  const ranked = sums.filter((s) => (s._sum.points ?? 0) > 0);
  if (ranked.length === 0) return [];
  const ids = ranked.map((r) => r.userId);
  const users = await db.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatarUrl: true,
      enrollments: { where: { course: { creatorId } }, select: { course: { select: { title: true } } } },
      badgeAwards: {
        where: { badge: { creatorId } },
        select: { badge: { select: { id: true, name: true, icon: true, threshold: true } } },
      },
    },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  const rows = ranked
    .map((r) => {
      const u = byId.get(r.userId);
      // Highest first: the first one is shown beside the name.
      const badges = u.badgeAwards.map((a) => a.badge).sort((a, b) => b.threshold - a.threshold);
      return { userId: u.id, name: u.name || u.email.split("@")[0], email: u.email, phone: u.phone ?? "", avatarUrl: u.avatarUrl, points: r._sum.points, badges, courses: u.enrollments.map((e) => e.course.title) };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  // Equal points share a rank: 1, 2, 2, 4.
  let rank = 0;
  return rows.map((row, i) => {
    if (i === 0 || row.points !== rows[i - 1].points) rank = i + 1;
    return { rank, ...row };
  });
}

// A spreadsheet treats a cell starting with = + - @ as a formula, so those are made plain text.
const cell = (v) => {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function leaderboardCsv(rows) {
  const head = ["Rank", "Name", "Email", "Phone", "Badges", "Points", "Courses"];
  const body = rows.map((r) => [r.rank, r.name, r.email, r.phone, r.badges.map((b) => b.name).join(", "), r.points, r.courses.join(", ")]);
  return [head, ...body].map((line) => line.map(cell).join(",")).join("\r\n");
}

// ---------------------------------------------------------------- the student's page

// For each creator where the student takes part: their points, badges and (if shown) the ranking, with
// other students reduced to a first name and initial.
export async function studentAchievements({ userId, period = "all", now = new Date() }) {
  const creators = await db.creator.findMany({
    where: { courses: { some: { gamification: { isNot: null }, enrollments: { some: { userId } } } } },
    select: { id: true, displayName: true },
    orderBy: { displayName: "asc" },
  });
  return Promise.all(
    creators.map(async (creator) => {
      const [settings, total, badges, rows] = await Promise.all([
        getSettings(creator.id),
        totalPoints(creator.id, userId),
        listBadges(creator.id),
        leaderboard({ creatorId: creator.id, period, now }),
      ]);
      const mine = await db.badgeAward.findMany({ where: { userId, badge: { creatorId: creator.id } }, select: { badgeId: true } });
      const have = new Set(mine.map((m) => m.badgeId));
      const own = rows.find((r) => r.userId === userId);
      return {
        creator: { id: creator.id, name: creator.displayName },
        pointName: settings.pointName,
        pointIcon: settings.pointIcon,
        total,
        rank: settings.showLeaderboard ? (own?.rank ?? null) : null,
        badges: badges.map((b) => ({ id: b.id, name: b.name, icon: b.icon, threshold: b.threshold, earned: have.has(b.id) })),
        leaderboard: settings.showLeaderboard
          ? rows.slice(0, 50).map((r) => ({ rank: r.rank, name: shortName(r.name === r.email.split("@")[0] ? "" : r.name), points: r.points, badge: r.badges[0] ?? null, me: r.userId === userId }))
          : null,
      };
    })
  );
}
