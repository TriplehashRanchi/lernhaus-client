import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { addStudents, deleteStudent, giveStudentOffers, offersForStudent, deleteStudents, revokeCourse, revokeOffer, studentDetails } from "@/app/dashboard/students/actions";
import { resetDb, makeCreator, makeOffer, makeUser } from "../helpers/factory.js";

let signedIn;
vi.mock("@/lib/auth", () => ({ requireModule: vi.fn(async () => signedIn) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/admin", async () => (await import("../helpers/fake-supabase.js")).fakeSupabaseAdmin());
const sendEmail = vi.fn(async () => ({ ok: true }));
vi.mock("@/lib/email", () => ({ sendEmail: (...a) => sendEmail(...a), emailConfigured: () => true }));


beforeEach(resetDb);

// A student who bought `offer` (its courses), with `done` lessons finished in its first course.
async function buy(offer, courses, student, done = 0) {
  const order = await db.order.create({
    data: { offerId: offer.id, userId: student.id, buyerName: "S", buyerEmail: student.email, buyerPhone: "9876543210", amountInr: 100, status: "PAID" },
  });
  for (const c of courses) await db.enrollment.create({ data: { userId: student.id, courseId: c.id, orderId: order.id } });
  const mod = await db.module.create({ data: { courseId: courses[0].id, title: "M", position: 0 } });
  for (let i = 0; i < 4; i++) {
    const lesson = await db.lesson.create({ data: { moduleId: mod.id, title: `L${i}`, position: i } });
    if (i < done) await db.lessonProgress.create({ data: { userId: student.id, lessonId: lesson.id } });
  }
}

describe("the student drawer on the Students page", () => {
  it("lists each offer with its courses and progress", async () => {
    const { creator, user } = await makeCreator();
    signedIn = { creator, user };
    const student = await makeUser();
    const bundle = await makeOffer(creator, { priceInr: 500_000, courses: 2 });
    await buy(bundle.offer, bundle.courses, student, 1);

    const d = await studentDetails(student.id);
    expect(d.ok).toBe(true);
    expect(d.offers).toHaveLength(1);
    expect(d.offers[0].courses).toHaveLength(2);
    expect(d.offers[0].courses[0]).toMatchObject({ n: 1, total: 4, pct: 25 });
    expect(d.courses).toBe(2);
  });

  it("refuses another school's student", async () => {
    const a = await makeCreator();
    const b = await makeCreator();
    const student = await makeUser();
    const offer = await makeOffer(b.creator);
    await buy(offer.offer, offer.courses, student);

    signedIn = { creator: a.creator, user: a.user };
    expect((await studentDetails(student.id)).error).toBe("Student not found.");
    expect((await studentDetails("nope")).error).toBe("Student not found.");
  });
});

describe("adding students by hand", () => {
  const one = { name: "Asha Rao", email: "Asha@Example.com", code: "+91", phone: "98123 45678" };
  const form = (offerId, students = [one]) => ({ offerIds: Array.isArray(offerId) ? offerId : [offerId], students });

  it("gives every course of the offer with a free order, makes the accounts and sends the access email", async () => {
    const { creator, user } = await makeCreator();
    signedIn = { creator, user };
    const { offer, courses } = await makeOffer(creator, { courses: 2 });
    sendEmail.mockClear();

    const two = { name: "Ravi", email: "ravi@example.com", code: "+44", phone: "7700 900123" };
    const res = await addStudents(form(offer.id, [one, two, { name: "", email: "", phone: "", code: "+91" }]));
    expect(res).toEqual({ ok: true, added: 2, skipped: 0 });
    const asha = await db.user.findUnique({ where: { email: "asha@example.com" } });
    expect(asha).toMatchObject({ name: "Asha Rao", phone: "9812345678" });
    expect((await db.user.findUnique({ where: { email: "ravi@example.com" } })).phone).toBe("+447700900123");
    const enrollments = await db.enrollment.findMany({ where: { userId: asha.id } });
    expect(enrollments.map((e) => e.courseId).sort()).toEqual(courses.map((c) => c.id).sort());
    const order = await db.order.findFirst({ where: { userId: asha.id } });
    expect(order).toMatchObject({ offerId: offer.id, amountInr: 0, status: "PAID" });
    expect(enrollments.every((e) => e.orderId === order.id)).toBe(true);
    expect(sendEmail.mock.calls.map((c) => c[0].to).sort()).toEqual(["asha@example.com", "ravi@example.com"]);
    expect((await studentDetails(asha.id)).offers[0].title).toBe(offer.title);

    // Again: Asha already has it and is skipped, a new student is added.
    const again = await addStudents(form(offer.id, [one, { name: "Meera", email: "meera@example.com", code: "+91", phone: "" }]));
    expect(again).toEqual({ ok: true, added: 1, skipped: 1 });
    expect((await addStudents(form(offer.id))).error).toMatch(/already has/);
  });

  it("can give several offers at once, one order and one set of courses for each", async () => {
    const { creator, user } = await makeCreator();
    signedIn = { creator, user };
    const first = await makeOffer(creator, { courses: 2 });
    const second = await makeOffer(creator);

    expect(await addStudents(form([first.offer.id, second.offer.id]))).toEqual({ ok: true, added: 1, skipped: 0 });
    const asha = await db.user.findUnique({ where: { email: "asha@example.com" } });
    expect(await db.order.count({ where: { userId: asha.id } })).toBe(2);
    expect(await db.enrollment.count({ where: { userId: asha.id } })).toBe(3);
    expect((await studentDetails(asha.id)).offers).toHaveLength(2);

    // Only the new offer is given the next time; the student counts as added because of it.
    const third = await makeOffer(creator);
    expect(await addStudents(form([first.offer.id, third.offer.id]))).toEqual({ ok: true, added: 1, skipped: 0 });
    expect(await db.order.count({ where: { userId: asha.id } })).toBe(3);
    expect((await addStudents(form([]))).error).toMatch(/at least one offer/);
  });

  it("refuses bad input, a draft offer, another school's offer and the demo", async () => {
    const { creator, user } = await makeCreator();
    const other = await makeCreator();
    signedIn = { creator, user };
    const { offer } = await makeOffer(creator);
    const theirs = await makeOffer(other.creator);
    const draft = await makeOffer(creator);
    await db.offer.update({ where: { id: draft.offer.id }, data: { status: "DRAFT" } });
    const b = { name: "B", email: "b@example.com", code: "+91", phone: "" };

    expect((await addStudents(form(offer.id, [{ ...b, email: "nope" }]))).error).toMatch(/Student 1.*valid email/);
    expect((await addStudents(form(offer.id, [b, { ...b, name: " ", email: "c@example.com" }]))).error).toMatch(/Student 2.*name/);
    expect((await addStudents(form(offer.id, [{ ...b, phone: "abc" }]))).error).toMatch(/phone/);
    expect((await addStudents(form(offer.id, []))).error).toMatch(/at least one/);
    expect((await addStudents(form(draft.offer.id, [b]))).error).toMatch(/published offer/);
    expect((await addStudents(form(theirs.offer.id, [b]))).error).toMatch(/published offer/);
    expect(await db.user.findUnique({ where: { email: "b@example.com" } })).toBeNull();
    signedIn = { creator: { ...creator, isDemo: true }, user };
    expect((await addStudents(form(offer.id, [b]))).error).toMatch(/demo/);
  });
});

describe("revoking access and deleting a student", () => {
  async function setup() {
    const { creator, user } = await makeCreator();
    signedIn = { creator, user };
    const student = await makeUser();
    const bundle = await makeOffer(creator, { courses: 2 });
    await buy(bundle.offer, bundle.courses, student, 2);
    const [first, second] = bundle.courses;
    await db.certificate.create({ data: { code: "CP-REV-0001", userId: student.id, courseId: first.id, studentName: "S", courseTitle: "C", creatorName: "C", title: "T", body: "b" } });
    return { creator, user, student, first, second };
  }

  it("revoking one course erases its progress, revokes its certificate and leaves the other course", async () => {
    const { student, first, second } = await setup();
    expect(await revokeCourse(student.id, first.id)).toEqual({ ok: true });
    expect(await db.enrollment.findUnique({ where: { userId_courseId: { userId: student.id, courseId: first.id } } })).toBeNull();
    expect(await db.enrollment.findUnique({ where: { userId_courseId: { userId: student.id, courseId: second.id } } })).not.toBeNull();
    expect(await db.lessonProgress.count({ where: { userId: student.id } })).toBe(0);
    expect((await db.certificate.findFirst({ where: { userId: student.id } })).revokedAt).not.toBeNull();
    expect(await db.order.count()).toBe(1); // sales records stay
    expect(await db.user.count({ where: { id: student.id } })).toBe(1);
    expect((await revokeCourse(student.id, first.id)).error).toMatch(/does not have/);
  });

  it("revoking an offer takes back all its courses and nothing else", async () => {
    const { creator, student, first, second } = await setup();
    const other = await makeOffer(creator);
    await buy(other.offer, other.courses, student, 1);
    const offerId = (await db.order.findFirst({ where: { userId: student.id, offer: { items: { some: { courseId: first.id } } } } })).offerId;

    expect(await revokeOffer(student.id, offerId)).toEqual({ ok: true, removed: 2 });
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: { in: [first.id, second.id] } } })).toBe(0);
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: other.courses[0].id } })).toBe(1);
    expect((await db.certificate.findFirst({ where: { userId: student.id } })).revokedAt).not.toBeNull();
    expect((await revokeOffer(student.id, offerId)).error).toMatch(/does not have/);
    expect((await revokeOffer(student.id, "none")).error).toMatch(/does not have/);

    const hand = await makeOffer(creator);
    await db.enrollment.create({ data: { userId: student.id, courseId: hand.courses[0].id } });
    expect(await revokeOffer(student.id, "none")).toEqual({ ok: true, removed: 1 });
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: hand.courses[0].id } })).toBe(0);
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: other.courses[0].id } })).toBe(1);
  });

  it("deleting a student takes back every course of this school only", async () => {
    const { student, first, second } = await setup();
    const other = await makeCreator();
    const theirs = await makeOffer(other.creator);
    await buy(theirs.offer, theirs.courses, student, 1);

    expect(await deleteStudent(student.id)).toEqual({ ok: true });
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: { in: [first.id, second.id] } } })).toBe(0);
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: theirs.courses[0].id } })).toBe(1);
    expect(await db.lessonProgress.count({ where: { userId: student.id, lesson: { module: { courseId: theirs.courses[0].id } } } })).toBe(1);
    expect(await db.user.count({ where: { id: student.id } })).toBe(1);
    expect((await studentDetails(student.id)).error).toBe("Student not found.");
    expect((await deleteStudent(student.id)).error).toBe("Student not found.");
  });

  it("refuses another school's student, a bad id and the demo", async () => {
    const { student, first } = await setup();
    const other = await makeCreator();
    signedIn = { creator: other.creator, user: other.user };
    expect((await revokeCourse(student.id, first.id)).error).toMatch(/does not have/);
    expect((await deleteStudent(student.id)).error).toBe("Student not found.");
    expect((await deleteStudent("nope")).error).toBe("Student not found.");
    expect((await revokeOffer(student.id, "none")).error).toMatch(/does not have/);
    signedIn = { creator: { ...other.creator, isDemo: true }, user: other.user };
    expect((await deleteStudent(student.id)).error).toMatch(/demo/);
    expect(await db.enrollment.count({ where: { userId: student.id } })).toBe(2);
  });
});

describe("deleting several students at once", () => {
  it("removes the ticked students from this school only, and skips other schools' students", async () => {
    const { creator, user } = await makeCreator();
    signedIn = { creator, user };
    const a = await makeUser();
    const b = await makeUser();
    const keep = await makeUser();
    const mine = await makeOffer(creator);
    for (const s of [a, b, keep]) await buy(mine.offer, mine.courses, s, 1);
    const other = await makeCreator();
    const theirs = await makeOffer(other.creator);
    const stranger = await makeUser();
    await buy(theirs.offer, theirs.courses, stranger);

    expect(await deleteStudents([a.id, b.id, stranger.id, "nope", a.id])).toEqual({ ok: true, removed: 2 });
    expect(await db.enrollment.count({ where: { userId: { in: [a.id, b.id] } } })).toBe(0);
    expect(await db.enrollment.count({ where: { userId: keep.id } })).toBe(1);
    expect(await db.enrollment.count({ where: { userId: stranger.id } })).toBe(1);
    expect((await deleteStudents([])).error).toMatch(/at least one/);
    expect((await deleteStudents([stranger.id])).error).toBe("Student not found.");
    signedIn = { creator: { ...creator, isDemo: true }, user };
    expect((await deleteStudents([keep.id])).error).toMatch(/demo/);
    expect(await db.enrollment.count({ where: { userId: keep.id } })).toBe(1);
  });
});

describe("giving an existing student more offers", () => {
  it("lists the offers, marks the ones they have, and gives the rest", async () => {
    const { creator, user } = await makeCreator();
    signedIn = { creator, user };
    const student = await makeUser();
    const a = await makeOffer(creator, { priceInr: 100_000 });
    const b = await makeOffer(creator, { priceInr: 200_000 });
    await buy(a.offer, a.courses, student);

    const list = await offersForStudent(student.id);
    expect(list.offers.find((o) => o.id === a.offer.id).has).toBe(true);
    expect(list.offers.find((o) => o.id === b.offer.id).has).toBe(false);
    expect(list.offers.find((o) => o.id === a.offer.id).given).toBe(true);
    expect(list.offers.find((o) => o.id === b.offer.id).given).toBe(false);

    expect((await giveStudentOffers(student.id, [b.offer.id])).ok).toBe(true);
    expect(await db.enrollment.count({ where: { userId: student.id, courseId: b.courses[0].id } })).toBe(1);
    expect((await giveStudentOffers(student.id, [a.offer.id, b.offer.id])).error).toMatch(/already has/);
  });

  it("refuses another school's student, a draft offer and the demo", async () => {
    const a = await makeCreator();
    const b = await makeCreator();
    const student = await makeUser();
    const theirs = await makeOffer(b.creator);
    await buy(theirs.offer, theirs.courses, student);
    const mine = await makeOffer(a.creator);

    signedIn = { creator: a.creator, user: a.user };
    expect((await giveStudentOffers(student.id, [mine.offer.id])).error).toBe("Student not found.");
    expect((await offersForStudent(student.id)).error).toBe("Student not found.");

    const own = await makeUser();
    await buy(mine.offer, mine.courses, own);
    expect((await giveStudentOffers(own.id, [theirs.offer.id])).error).toBe("Pick your published offers.");

    signedIn = { creator: { ...a.creator, isDemo: true }, user: a.user };
    expect((await giveStudentOffers(own.id, [mine.offer.id])).error).toMatch(/demo/);
  });
});
