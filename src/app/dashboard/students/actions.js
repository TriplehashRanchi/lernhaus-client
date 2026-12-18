"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { grantOffer, resolveBuyerAccount } from "@/lib/fulfil";
import { revokeCertificates } from "@/lib/certificates";
import { normalPhone } from "@/lib/leads";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_ADD = 50;
const MAX_OFFERS = 10;

// The phone as the app keeps it: an Indian number (+91) as plain digits, any other country as +code and digits.
function phoneWith(c, number) {
  const raw = String(number ?? "").trim();
  if (!raw) return { phone: "" };
  const code = String(c ?? "");
  const full = raw.startsWith("+") || !code || code === "+91" ? raw : `${code}${raw}`;
  const phone = normalPhone(full);
  return phone ? { phone } : { error: true };
}

// The coach adds students by hand: gives them one or more of the school's published offers, so they get every course in
// them. Each offer is recorded as a free (₹0) order, like a free-offer sign-up, and the student gets the usual access email
// for each. A new email gets an account (the same way a buyer does); an email that already has one is not changed. A student
// who already has everything chosen is skipped. form: { offerIds, students: [{ name, email, phone, code }] }. Empty rows are ignored.
export async function addStudents(form) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: "The demo school can't add students." };
  const f = form && typeof form === "object" ? form : {};
  const wanted = [...new Set((Array.isArray(f.offerIds) ? f.offerIds : []).map(String))];
  if (!wanted.length) return { error: "Pick at least one offer." };
  if (wanted.length > MAX_OFFERS) return { error: `Pick up to ${MAX_OFFERS} offers at a time.` };
  const offers = await db.offer.findMany({
    where: { id: { in: wanted }, creatorId: creator.id, status: "PUBLISHED", items: { some: { course: { status: "PUBLISHED" } } } },
    include: { items: { include: { course: { select: { status: true } } } }, creator: { select: { displayName: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (offers.length !== wanted.length) return { error: "Pick your published offers." };

  const rows = (Array.isArray(f.students) ? f.students : []).slice(0, MAX_ADD + 1).map((s, i) => ({ s: s ?? {}, n: i + 1 })).filter(({ s }) => [s.name, s.email, s.phone].some((v) => String(v ?? "").trim()));
  if (!rows.length) return { error: "Add at least one student." };
  if (rows.length > MAX_ADD) return { error: `Add up to ${MAX_ADD} students at a time.` };

  const clean = [];
  const seen = new Set();
  for (const { s, n } of rows) {
    const name = String(s.name ?? "").trim().slice(0, 120);
    const email = String(s.email ?? "").trim().toLowerCase().slice(0, 254);
    if (!name) return { error: `Student ${n}: enter the name.` };
    if (!EMAIL.test(email)) return { error: `Student ${n}: enter a valid email address.` };
    const p = phoneWith(s.code, s.phone);
    if (p.error) return { error: `Student ${n}: enter a valid phone number, or leave it empty.` };
    if (seen.has(email)) continue;
    seen.add(email);
    clean.push({ name, email, phone: p.phone });
  }

  let added = 0;
  for (const { name, email, phone } of clean) {
    const { user } = await resolveBuyerAccount({ name, email, phone: phone || null });
    let gave = false;
    for (const offer of offers) {
      const granted = await grantOffer({ offer, user, buyer: { name: user.name || name, email, phone: phone || user.phone || "" } });
      if (!granted.already) gave = true;
    }
    if (gave) added++;
  }
  revalidatePath("/dashboard/students");
  if (added === 0) return { error: clean.length === 1 ? "This student already has " + (offers.length === 1 ? "that offer." : "those offers.") : "These students already have " + (offers.length === 1 ? "that offer." : "those offers.") };
  return { ok: true, added, skipped: clean.length - added };
}

// Takes these courses back from a student: their progress in them is erased, their certificates for them are revoked
// and the access goes. Orders are kept. Only courses of this school are touched.
async function takeBack(userId, courseIds, creatorId) {
  const mine = await db.enrollment.findMany({ where: { userId, courseId: { in: courseIds }, course: { creatorId } }, select: { courseId: true } });
  if (!mine.length) return 0;
  const ids = mine.map((e) => e.courseId);
  await db.$transaction(async (tx) => {
    await tx.lessonProgress.deleteMany({ where: { userId, lesson: { module: { courseId: { in: ids } } } } });
    await tx.enrollment.deleteMany({ where: { userId, courseId: { in: ids } } });
    for (const courseId of ids) await revokeCertificates(tx, userId, courseId);
  });
  return ids.length;
}

const isId = (v) => /^[0-9a-f-]{36}$/i.test(String(v ?? ""));
const DEMO = "The demo school can't change its students.";

// Takes one course back from a student. They keep their account and their other courses.
export async function revokeCourse(userId, courseId) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: DEMO };
  if (!isId(userId)) return { error: "Student not found." };
  const n = await takeBack(String(userId), [String(courseId ?? "")], creator.id);
  if (!n) return { error: "That student does not have this course." };
  revalidatePath("/dashboard/students");
  return { ok: true };
}

// Takes back every course one offer gave a student ("none": the courses they were given with no offer). The same as
// revoking each of those courses one by one.
export async function revokeOffer(userId, offerId) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: DEMO };
  if (!isId(userId)) return { error: "Student not found." };
  const given = await db.enrollment.findMany({
    where: { userId: String(userId), course: { creatorId: creator.id }, ...(offerId === "none" ? { orderId: null } : { order: { offerId: String(offerId ?? "") } }) },
    select: { courseId: true },
  });
  if (!given.length) return { error: "That student does not have this offer." };
  await takeBack(String(userId), given.map((e) => e.courseId), creator.id);
  revalidatePath("/dashboard/students");
  return { ok: true, removed: given.length };
}

// Removes a student from this school: every one of this school's courses is taken back. Their account, their other
// schools and the school's orders stay.
export async function deleteStudent(userId) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: DEMO };
  if (!isId(userId)) return { error: "Student not found." };
  const mine = await db.enrollment.findMany({ where: { userId: String(userId), course: { creatorId: creator.id } }, select: { courseId: true } });
  if (!mine.length) return { error: "Student not found." };
  await takeBack(String(userId), mine.map((e) => e.courseId), creator.id);
  revalidatePath("/dashboard/students");
  return { ok: true };
}

// Removes several students from this school at once (see deleteStudent). Students that are not this school's are skipped.
export async function deleteStudents(userIds) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: DEMO };
  const ids = [...new Set((Array.isArray(userIds) ? userIds : []).map(String).filter(isId))].slice(0, 200);
  if (!ids.length) return { error: "Pick at least one student." };
  const mine = await db.enrollment.findMany({ where: { userId: { in: ids }, course: { creatorId: creator.id } }, select: { userId: true, courseId: true } });
  const byUser = new Map();
  for (const e of mine) byUser.set(e.userId, [...(byUser.get(e.userId) ?? []), e.courseId]);
  for (const [userId, courseIds] of byUser) await takeBack(userId, courseIds, creator.id);
  revalidatePath("/dashboard/students");
  if (!byUser.size) return { error: "Student not found." };
  return { ok: true, removed: byUser.size };
}

// One student of this school, for the Students page drawer: contact details, when they joined and how far they are in
// each of this school's courses. Only a student who is in one of this school's courses can be opened.
export async function studentDetails(userId) {
  const { creator } = await requireModule("students", "/dashboard/students");
  const id = String(userId ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Student not found." };

  const enrollments = await db.enrollment.findMany({
    where: { userId: id, course: { creatorId: creator.id } },
    orderBy: { createdAt: "asc" },
    include: { course: { select: { id: true, title: true } }, order: { select: { answers: true, utmLink: true, offer: { select: { id: true, title: true, priceInr: true } } } }, user: { select: { name: true, email: true, phone: true } } },
  });
  if (!enrollments.length) return { error: "Student not found." };

  const courseIds = enrollments.map((e) => e.courseId);
  const lessons = await db.lesson.findMany({ where: { module: { courseId: { in: courseIds } } }, select: { id: true, module: { select: { courseId: true } } } });
  const courseOf = new Map(lessons.map((l) => [l.id, l.module.courseId]));
  const total = new Map();
  for (const l of lessons) total.set(l.module.courseId, (total.get(l.module.courseId) ?? 0) + 1);
  const done = await db.lessonProgress.findMany({ where: { userId: id, lessonId: { in: lessons.map((l) => l.id) } }, select: { lessonId: true } });
  const doneCount = new Map();
  for (const d of done) doneCount.set(courseOf.get(d.lessonId), (doneCount.get(courseOf.get(d.lessonId)) ?? 0) + 1);

  // The offers the student bought, dearest first, each with the courses it gave. Courses with no purchase go last.
  const groups = new Map();
  for (const e of enrollments) {
    const offer = e.order?.offer;
    const key = offer?.id ?? "none";
    const g = groups.get(key) ?? { id: key, title: offer?.title ?? "Added without a purchase", price: offer ? offer.priceInr : -1, courses: [], answers: [], utm: "" };
    if (!g.utm && e.order?.utmLink) g.utm = e.order.utmLink;
    for (const a of Array.isArray(e.order?.answers) ? e.order.answers : []) if (a?.title && a?.value && !g.answers.some((x) => x.title === a.title && x.value === a.value)) g.answers.push({ title: String(a.title), value: String(a.value) });
    const t = total.get(e.courseId) ?? 0;
    const n = doneCount.get(e.courseId) ?? 0;
    g.courses.push({ id: e.courseId, title: e.course.title, joined: e.createdAt.toISOString(), n, total: t, pct: t ? Math.round((n / t) * 100) : 0 });
    groups.set(key, g);
  }

  const { name, email, phone } = enrollments[0].user;
  return {
    ok: true,
    name: name || "",
    email,
    phone: phone || "",
    joined: enrollments[0].createdAt.toISOString(),
    offers: [...groups.values()].sort((a, b) => b.price - a.price).map(({ price, ...g }) => g),
    courses: enrollments.length,
  };
}

// The school's published offers a student could be given, each with whether they already have every course in it and
// whether one of their orders is for that offer (so it can be revoked).
export async function offersForStudent(userId) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: DEMO };
  if (!isId(userId)) return { error: "Student not found." };
  const mine = await db.enrollment.findMany({ where: { userId: String(userId), course: { creatorId: creator.id } }, select: { courseId: true, order: { select: { offerId: true } } } });
  if (!mine.length) return { error: "Student not found." };
  const owned = new Set(mine.map((e) => e.courseId));
  const bought = new Set(mine.map((e) => e.order?.offerId).filter(Boolean));
  const offers = await db.offer.findMany({
    where: { creatorId: creator.id, status: "PUBLISHED", items: { some: { course: { status: "PUBLISHED" } } } },
    orderBy: { title: "asc" },
    select: { id: true, title: true, items: { select: { courseId: true, course: { select: { status: true } } } } },
  });
  return { ok: true, offers: offers.map((o) => ({ id: o.id, title: o.title, has: o.items.filter((i) => i.course.status === "PUBLISHED").every((i) => owned.has(i.courseId)), given: bought.has(o.id) })) };
}

// Gives an existing student more of this school's published offers: every course in them, a free (₹0) order and the usual
// access email for each. An offer they already have in full is skipped.
export async function giveStudentOffers(userId, offerIds) {
  const { creator } = await requireModule("students", "/dashboard/students");
  if (creator.isDemo) return { error: DEMO };
  if (!isId(userId)) return { error: "Student not found." };
  const wanted = [...new Set((Array.isArray(offerIds) ? offerIds : []).map(String))];
  if (!wanted.length) return { error: "Pick at least one offer." };
  if (wanted.length > MAX_OFFERS) return { error: `Pick up to ${MAX_OFFERS} offers at a time.` };
  const user = await db.user.findFirst({ where: { id: String(userId), enrollments: { some: { course: { creatorId: creator.id } } } } });
  if (!user) return { error: "Student not found." };
  const offers = await db.offer.findMany({
    where: { id: { in: wanted }, creatorId: creator.id, status: "PUBLISHED", items: { some: { course: { status: "PUBLISHED" } } } },
    include: { items: { include: { course: { select: { status: true } } } }, creator: { select: { displayName: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (offers.length !== wanted.length) return { error: "Pick your published offers." };
  let given = 0;
  for (const offer of offers) {
    const granted = await grantOffer({ offer, user, buyer: { name: user.name || "", email: user.email, phone: user.phone || "" } });
    if (!granted.already) given++;
  }
  revalidatePath("/dashboard/students");
  if (!given) return { error: "This student already has " + (offers.length === 1 ? "that offer." : "those offers.") };
  return { ok: true, given, skipped: offers.length - given };
}
