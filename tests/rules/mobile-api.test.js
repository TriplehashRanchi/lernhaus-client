import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { resetDb, makeCreator, makeOffer, makePendingOrder, makeUser } from "../helpers/factory.js";
import { GET as meGET, DELETE as meDELETE, PATCH as mePATCH } from "@/app/api/mobile/v1/me/route";
import { GET as purchasesGET } from "@/app/api/mobile/v1/me/purchases/route";
import { GET as affiliateGET } from "@/app/api/mobile/v1/affiliate/route";
import { GET as certificatesGET } from "@/app/api/mobile/v1/certificates/route";
import { GET as achievementsGET } from "@/app/api/mobile/v1/achievements/route";
import { PUT as affiliatePayPUT } from "@/app/api/mobile/v1/affiliate/[id]/payment/route";
import { GET as coursesGET } from "@/app/api/mobile/v1/courses/route";
import { GET as courseGET } from "@/app/api/mobile/v1/courses/[id]/route";
import { GET as lessonGET } from "@/app/api/mobile/v1/lessons/[id]/route";
import { GET as quizGET } from "@/app/api/mobile/v1/lessons/[id]/assignment/route";
import { POST as quizStartPOST } from "@/app/api/mobile/v1/lessons/[id]/assignment/start/route";
import { POST as quizSubmitPOST } from "@/app/api/mobile/v1/lessons/[id]/assignment/submit/route";
import { POST as completePOST } from "@/app/api/mobile/v1/lessons/[id]/complete/route";
import { POST as requestCodePOST } from "@/app/api/mobile/v1/auth/request-code/route";
import { POST as verifyPOST } from "@/app/api/mobile/v1/auth/verify/route";
import { POST as refreshPOST } from "@/app/api/mobile/v1/auth/refresh/route";
import { POST as logoutPOST } from "@/app/api/mobile/v1/auth/logout/route";
import { GET as workshopsGET } from "@/app/api/mobile/v1/workshops/route";
import { sendEmail } from "@/lib/email";

// The phone app's API: who may call it, that a student only ever sees their own courses, and the sign-in steps.
// Supabase, the file store, the video service and email are replaced by simple stand-ins.

const tokens = new Map(); // access token -> { id, email }
const signedOut = [];
const deletedSignIns = [];
const codes = new Map(); // email -> the code that works
const refreshTokens = new Map(); // refresh token -> user

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: {
      getUser: async (token) => {
        const u = tokens.get(token);
        return u ? { data: { user: { id: u.id, email: u.email, user_metadata: {} } }, error: null } : { data: { user: null }, error: new Error("bad token") };
      },
      admin: {
        signOut: async (token) => void signedOut.push(token),
        deleteUser: async (id) => (deletedSignIns.push(id), { error: null }),
        generateLink: async ({ email }) => ({ data: { properties: { email_otp: codes.get(email) ?? "123456" } }, error: null }),
      },
    },
  }),
}));
vi.mock("@/lib/supabase/anon", () => ({
  createAnonClient: () => ({
    auth: {
      verifyOtp: async ({ email, token }) => {
        const right = codes.get(email) === token;
        const user = right ? [...tokens.values()].find((u) => u.email === email) : null;
        return right && user
          ? { data: { user: { id: user.id, email, user_metadata: {} }, session: { access_token: `access-${user.id}`, refresh_token: `refresh-${user.id}`, expires_at: 2_000_000_000 } }, error: null }
          : { data: { user: null, session: null }, error: Object.assign(new Error("bad"), { status: 400 }) };
      },
      refreshSession: async ({ refresh_token }) => {
        const user = refreshTokens.get(refresh_token);
        return user
          ? { data: { session: { access_token: `new-${user.id}`, refresh_token: `refresh2-${user.id}`, expires_at: 2_000_000_000 } }, error: null }
          : { data: { session: null }, error: new Error("bad refresh token") };
      },
    },
  }),
}));
vi.mock("@/lib/email", () => ({ emailConfigured: () => true, sendEmail: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/r2", () => ({ signedDownloadUrl: async (path) => `https://files.example.test/${path}?signed=1`, deletePrivate: async () => {} }));
vi.mock("@/lib/bunny", () => ({ signedEmbedUrl: async (id) => `https://player.example.test/${id}?token=x`, syncVideoStatus: async () => "READY" }));

afterAll(() => db.$disconnect());

// A student with a signed-in token.
async function student() {
  const user = await makeUser();
  const token = `access-${user.id}`;
  tokens.set(token, { id: user.id, email: user.email });
  refreshTokens.set(`refresh-${user.id}`, user);
  return { user, token };
}

const req = (path, token, { method = "GET", body } = {}) =>
  new Request(`http://localhost/api/mobile/v1${path}`, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
const ctx = (id) => ({ params: Promise.resolve({ id }) });

// A published course: section 1 (open) with a reading lesson and a file lesson, section 2 that opens after 7 days.
async function makeCourse(creator, { dripType = "ENROLMENT_DATE", status = "PUBLISHED" } = {}) {
  const course = await db.course.create({ data: { creatorId: creator.id, slug: `c-${randomUUID().slice(0, 8)}`, title: "Light", status, dripType } });
  const one = await db.module.create({ data: { courseId: course.id, title: "Seeing light", position: 0, dripAfterDays: 0 } });
  const two = await db.module.create({ data: { courseId: course.id, title: "Composition", position: 1, dripAfterDays: 7 } });
  const read = await db.lesson.create({ data: { moduleId: one.id, title: "Notes", type: "TEXT", position: 0, contentHtml: "<p>Hello</p><script>alert(1)</script>", description: "<p>About</p>" } });
  const pdf = await db.lesson.create({ data: { moduleId: one.id, title: "Workbook", type: "PDF", position: 1, filePath: "private/workbook.pdf", fileName: "workbook.pdf", fileMime: "application/pdf", fileSize: 1234 } });
  const later = await db.lesson.create({ data: { moduleId: two.id, title: "Thirds", type: "VIDEO", position: 0, videoProvider: "BUNNY_STREAM", videoRef: "secret-video-id", videoStatus: "READY", durationSec: 300 } });
  await db.lessonAttachment.create({ data: { lessonId: read.id, name: "Cheatsheet.pdf", filePath: "private/cheat.pdf", fileSize: 99, fileMime: "application/pdf" } });
  return { course, read, pdf, later };
}
const enrol = (user, course) => db.enrollment.create({ data: { userId: user.id, courseId: course.id } });

beforeEach(async () => {
  await resetDb();
  tokens.clear();
  codes.clear();
  refreshTokens.clear();
  signedOut.length = 0;
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("who may call the API", () => {
  it("turns away a missing, malformed or unknown token with 401", async () => {
    for (const header of [undefined, "Bearer", "Basic abc", "Bearer not-a-real-token"]) {
      const res = await meGET(new Request("http://localhost/api/mobile/v1/me", { headers: header ? { authorization: header } : {} }));
      expect(res.status).toBe(401);
      expect((await res.json()).code).toBe("unauthorised");
    }
  });

  it("tells a student who they are, and nothing else about the account", async () => {
    const { user, token } = await student();
    const res = await meGET(req("/me", token));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { id: user.id, email: user.email, name: "Test Student", avatarUrl: null, phone: null, memberSince: user.createdAt.toISOString() },
      features: { isAffiliate: false, storefrontSlug: null },
    });
  });

  it("names the storefront of the school the student joined last", async () => {
    const { creator } = await makeCreator();
    const { user, token } = await student();
    const { course } = await makeCourse(creator);
    await enrol(user, course);
    const body = await (await meGET(req("/me", token))).json();
    expect(body.features.storefrontSlug).toBe(creator.slug);
  });

  it("does not answer a school owner: they use the website", async () => {
    const { user } = await makeCreator();
    tokens.set("owner-token", { id: user.id, email: user.email });
    const res = await meGET(req("/me", "owner-token"));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("not_a_student");
  });

  it("never caches an answer", async () => {
    const { token } = await student();
    expect((await meGET(req("/me", token))).headers.get("cache-control")).toBe("no-store");
  });
});

describe("a student's courses", () => {
  it("lists only the courses they have, with progress", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const b = await student();
    const { course, read } = await makeCourse(creator);
    await makeCourse(creator, { status: "DRAFT" });
    await enrol(a.user, course);
    await db.lessonProgress.create({ data: { userId: a.user.id, lessonId: read.id } });

    const mine = (await (await coursesGET(req("/courses", a.token))).json()).courses;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id: course.id, title: "Light", lessons: 3, sections: 2, done: 1, percent: 33, state: "in-progress" });

    expect((await (await coursesGET(req("/courses", b.token))).json()).courses).toEqual([]);
  });

  it("shows a course with its sections, closed ones marked, and never leaks file paths or video ids", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, read } = await makeCourse(creator);
    await enrol(a.user, course);

    const res = await courseGET(req(`/courses/${course.id}`, a.token), ctx(course.id));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/secret-video-id|private\/|contentHtml|filePath|videoRef/);
    const body = JSON.parse(text);
    expect(body.progress).toMatchObject({ done: 0, total: 3 });
    expect(body.nextLessonId).toBe(read.id);
    expect(body.certificate).toBeNull();
    // Once earned, the certificate comes with the course; taken back, it does not.
    const cert = await db.certificate.create({ data: { code: "CP-TEST-0001", userId: a.user.id, courseId: course.id, studentName: "A", courseTitle: course.title, creatorName: "C", title: "Certificate", body: "" } });
    const withCert = await (await courseGET(req(`/courses/${course.id}`, a.token), ctx(course.id))).json();
    expect(withCert.certificate).toEqual({ code: "CP-TEST-0001", path: "/certificates/CP-TEST-0001" });
    await db.certificate.update({ where: { id: cert.id }, data: { revokedAt: new Date() } });
    expect((await (await courseGET(req(`/courses/${course.id}`, a.token), ctx(course.id))).json()).certificate).toBeNull();
    expect(body.sections[0]).toMatchObject({ title: "Seeing light", locked: false, lockText: null });
    expect(body.sections[0].lessons[0]).toMatchObject({ id: read.id, type: "TEXT", resources: 1, done: false, locked: false });
    expect(body.sections[1]).toMatchObject({ title: "Composition", locked: true });
    expect(body.sections[1].lockText).toMatch(/^Opens on /);
    expect(body.sections[1].lessons[0].locked).toBe(true);
  });

  it("answers 404 for a course they do not have, the same as for one that does not exist", async () => {
    const { creator } = await makeCreator();
    const b = await student();
    const { course } = await makeCourse(creator);
    for (const id of [course.id, "nope"]) {
      const res = await courseGET(req(`/courses/${id}`, b.token), ctx(id));
      expect(res.status).toBe(404);
    }
  });

  it("does not open a draft course", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course } = await makeCourse(creator, { status: "DRAFT" });
    await enrol(a.user, course);
    expect((await courseGET(req(`/courses/${course.id}`, a.token), ctx(course.id))).status).toBe(404);
  });
});

describe("a lesson", () => {
  it("gives the cleaned text, the files with working links, and the way to the next lesson", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, read, pdf } = await makeCourse(creator);
    await enrol(a.user, course);

    const body = await (await lessonGET(req(`/lessons/${read.id}`, a.token), ctx(read.id))).json();
    expect(body).toMatchObject({ id: read.id, courseId: course.id, type: "TEXT", locked: false, previousLessonId: null, nextLessonId: pdf.id });
    expect(body.content).toEqual({ kind: "text", html: "<p>Hello</p>" });
    expect(body.description).toBe("<p>About</p>");
    expect(body.resources).toEqual([expect.objectContaining({ name: "Cheatsheet.pdf", size: 99, url: "https://files.example.test/private/cheat.pdf?signed=1" })]);

    const file = await (await lessonGET(req(`/lessons/${pdf.id}`, a.token), ctx(pdf.id))).json();
    expect(file.content).toEqual({ kind: "pdf", url: "https://files.example.test/private/workbook.pdf?signed=1", name: "workbook.pdf", mime: "application/pdf", size: 1234 });
  });

  it("says why a closed lesson is closed and sends no content", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, later } = await makeCourse(creator);
    await enrol(a.user, course);
    const text = await (await lessonGET(req(`/lessons/${later.id}`, a.token), ctx(later.id))).text();
    expect(text).not.toMatch(/secret-video-id|player\.example/);
    expect(JSON.parse(text)).toMatchObject({ locked: true, content: null, resources: [], lockText: expect.stringMatching(/^Opens on /) });
  });

  it("plays a video through the signed player link only once the section is open", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, later } = await makeCourse(creator, { dripType: "NO_DRIP" });
    await enrol(a.user, course);
    const body = await (await lessonGET(req(`/lessons/${later.id}`, a.token), ctx(later.id))).json();
    expect(body.content).toMatchObject({ kind: "video", provider: "BUNNY_STREAM", embedUrl: "https://player.example.test/secret-video-id?token=x", notice: null });
  });

  it("answers 404 to a student who does not have the course", async () => {
    const { creator } = await makeCreator();
    const b = await student();
    const { read } = await makeCourse(creator);
    expect((await lessonGET(req(`/lessons/${read.id}`, b.token), ctx(read.id))).status).toBe(404);
    expect((await lessonGET(req(`/lessons/nope`, b.token), ctx("nope"))).status).toBe(404);
  });
});

describe("marking a lesson complete", () => {
  it("saves it for the student, and can undo it", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, read } = await makeCourse(creator);
    await enrol(a.user, course);

    const done = await completePOST(req(`/lessons/${read.id}/complete`, a.token, { method: "POST", body: {} }), ctx(read.id));
    expect(done.status).toBe(200);
    expect(await done.json()).toMatchObject({ ok: true, done: true, nextLessonId: expect.any(String) });
    expect(await db.lessonProgress.count({ where: { userId: a.user.id, lessonId: read.id } })).toBe(1);

    const undone = await completePOST(req(`/lessons/${read.id}/complete`, a.token, { method: "POST", body: { done: false } }), ctx(read.id));
    expect((await undone.json()).done).toBe(false);
    expect(await db.lessonProgress.count({ where: { userId: a.user.id, lessonId: read.id } })).toBe(0);
  });

  it("does nothing for a student who does not have the course", async () => {
    const { creator } = await makeCreator();
    const b = await student();
    const { read } = await makeCourse(creator);
    const res = await completePOST(req(`/lessons/${read.id}/complete`, b.token, { method: "POST", body: {} }), ctx(read.id));
    expect(res.status).toBe(404);
    expect(await db.lessonProgress.count()).toBe(0);
  });

  it("refuses a lesson in a closed section", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, later } = await makeCourse(creator);
    await enrol(a.user, course);
    const res = await completePOST(req(`/lessons/${later.id}/complete`, a.token, { method: "POST", body: {} }), ctx(later.id));
    expect(res.status).toBe(403);
    expect(await db.lessonProgress.count()).toBe(0);
  });

  it("refuses to complete a published assignment by hand", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const { course, read } = await makeCourse(creator);
    await enrol(a.user, course);
    await db.lesson.update({ where: { id: read.id }, data: { type: "ASSIGNMENT" } });
    await db.assignment.create({ data: { lessonId: read.id, published: true, questions: [] } });
    const res = await completePOST(req(`/lessons/${read.id}/complete`, a.token, { method: "POST", body: {} }), ctx(read.id));
    expect(res.status).toBe(403);
    expect(await db.lessonProgress.count()).toBe(0);
  });

  it("needs a token", async () => {
    const res = await completePOST(req("/lessons/x/complete", null, { method: "POST", body: {} }), ctx("x"));
    expect(res.status).toBe(401);
  });
});

describe("signing in from the app", () => {
  it("emails a code to an account that exists, and tells an unknown email there is no account", async () => {
    const { user } = await student();
    const known = await requestCodePOST(req("/auth/request-code", null, { method: "POST", body: { email: user.email } }));
    expect(known.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);

    const unknown = await requestCodePOST(req("/auth/request-code", null, { method: "POST", body: { email: "nobody@example.test" } }));
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toMatchObject({ code: "no_account" });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("refuses something that is not an email", async () => {
    const res = await requestCodePOST(req("/auth/request-code", null, { method: "POST", body: { email: "nope" } }));
    expect(res.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("gives a session for the right code and none for a wrong one", async () => {
    const { user } = await student();
    codes.set(user.email, "424242");

    const wrong = await verifyPOST(req("/auth/verify", null, { method: "POST", body: { email: user.email, code: "000000" } }));
    expect(wrong.status).toBe(400);
    const wrongBody = await wrong.json();
    expect(wrongBody.code).toBe("wrong");
    expect(wrongBody.session).toBeUndefined();

    const right = await verifyPOST(req("/auth/verify", null, { method: "POST", body: { email: user.email, code: "424242" } }));
    expect(right.status).toBe(200);
    expect(await right.json()).toMatchObject({ ok: true, session: { accessToken: `access-${user.id}`, refreshToken: `refresh-${user.id}`, expiresAt: 2_000_000_000 }, user: { id: user.id } });
  });

  it("locks the email after too many wrong codes, even for the right one", async () => {
    const { user } = await student();
    codes.set(user.email, "424242");
    for (let i = 0; i < 8; i++) await verifyPOST(req("/auth/verify", null, { method: "POST", body: { email: user.email, code: "000000" } }));
    const res = await verifyPOST(req("/auth/verify", null, { method: "POST", body: { email: user.email, code: "424242" } }));
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("locked");
  });

  it("gives no session to a school owner", async () => {
    const { user } = await makeCreator();
    tokens.set("owner", { id: user.id, email: user.email });
    codes.set(user.email, "424242");
    const res = await verifyPOST(req("/auth/verify", null, { method: "POST", body: { email: user.email, code: "424242" } }));
    expect(res.status).toBe(403);
    expect((await res.json()).session).toBeUndefined();
  });

  it("renews a session, and refuses an unknown refresh token", async () => {
    const { user } = await student();
    const ok = await refreshPOST(req("/auth/refresh", null, { method: "POST", body: { refreshToken: `refresh-${user.id}` } }));
    expect(ok.status).toBe(200);
    expect((await ok.json()).session.accessToken).toBe(`new-${user.id}`);
    expect((await refreshPOST(req("/auth/refresh", null, { method: "POST", body: { refreshToken: "stolen" } }))).status).toBe(401);
    expect((await refreshPOST(req("/auth/refresh", null, { method: "POST", body: {} }))).status).toBe(401);
  });

  it("ends the session on the server when the student logs out", async () => {
    const { token } = await student();
    expect((await logoutPOST(req("/auth/logout", token, { method: "POST" }))).status).toBe(200);
    expect(signedOut).toEqual([token]);
  });
});

describe('a quiz (assignment) lesson', () => {
  // A published quiz in the first section: one single-choice question (right answer b) and one written question.
  async function makeQuiz(creator, enrolled) {
    const { course, read } = await makeCourse(creator);
    const lesson = await db.lesson.create({ data: { moduleId: read.moduleId, title: 'Quiz', type: 'ASSIGNMENT', position: 5 } });
    const questions = [
      { id: 'q1', type: 'single', text: 'Pick b', image: '', marks: 2, options: [{ id: 'a', text: 'A', image: '', correct: false }, { id: 'b', text: 'B', image: '', correct: true }] },
    ];
    await db.assignment.create({ data: { lessonId: lesson.id, published: true, passPercent: 50, questions } });
    if (enrolled) await enrol(enrolled, course);
    return lesson;
  }

  it('needs a token, and is closed to a student without the course', async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const b = await student();
    const lesson = await makeQuiz(creator, a.user);
    expect((await quizGET(req('/lessons/x/assignment'), ctx(lesson.id))).status).toBe(401);
    expect((await quizGET(req('/lessons/x/assignment', b.token), ctx(lesson.id))).status).toBe(404);
    expect((await quizStartPOST(req('/x', b.token, { method: 'POST' }), ctx(lesson.id))).status).toBe(400);
  });

  it('starts an attempt without the right answers, then grades it and completes the lesson', async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const lesson = await makeQuiz(creator, a.user);
    const start = await (await quizStartPOST(req('/x', a.token, { method: 'POST' }), ctx(lesson.id))).json();
    expect(start.open.questions).toHaveLength(1);
    expect(JSON.stringify(start.open)).not.toContain('correct');
    const done = await quizSubmitPOST(req('/x', a.token, { method: 'POST', body: { attemptId: start.open.id, answers: { q1: ['b'] } } }), ctx(lesson.id));
    expect(done.status).toBe(200);
    const result = (await done.json()).result;
    expect(result).toMatchObject({ status: 'PASSED', score: 2, total: 2 });
    expect(await db.lessonProgress.count({ where: { userId: a.user.id, lessonId: lesson.id } })).toBe(1);
  });

  it("does not let a student hand in another student's attempt", async () => {
    const { creator } = await makeCreator();
    const a = await student();
    const b = await student();
    const lesson = await makeQuiz(creator, a.user);
    const start = await (await quizStartPOST(req('/x', a.token, { method: 'POST' }), ctx(lesson.id))).json();
    const stolen = await quizSubmitPOST(req('/x', b.token, { method: 'POST', body: { attemptId: start.open.id, answers: { q1: ['b'] } } }), ctx(lesson.id));
    expect(stolen.status).toBe(404);
    expect(await db.assignmentAttempt.findUnique({ where: { id: start.open.id } })).toMatchObject({ status: 'OPEN' });
  });
});

describe("deleting the account", () => {
  it("needs a token and the word DELETE, then removes the student and their sign-in", async () => {
    const a = await student();
    expect((await meDELETE(req("/me", null, { method: "DELETE", body: { confirm: "DELETE" } }))).status).toBe(401);
    expect((await meDELETE(req("/me", a.token, { method: "DELETE", body: { confirm: "no" } }))).status).toBe(400);
    expect(await db.user.findUnique({ where: { id: a.user.id } })).not.toBeNull();
    expect((await meDELETE(req("/me", a.token, { method: "DELETE", body: { confirm: "DELETE" } }))).status).toBe(200);
    expect(await db.user.findUnique({ where: { id: a.user.id } })).toBeNull();
    expect(deletedSignIns).toContain(a.user.id);
  });
});

describe("editing the profile", () => {
  it("saves a valid name and phone, refuses bad ones field by field, and needs a token", async () => {
    const a = await student();
    expect((await mePATCH(req("/me", null, { method: "PATCH", body: { name: "Asha Rao", phone: "" } }))).status).toBe(401);

    const bad = await mePATCH(req("/me", a.token, { method: "PATCH", body: { name: "A", phone: "12345" } }));
    expect(bad.status).toBe(400);
    const errs = (await bad.json()).fieldErrors;
    expect(errs.name).toBeTruthy();
    expect(errs.phone).toBeTruthy();

    const ok = await mePATCH(req("/me", a.token, { method: "PATCH", body: { name: "  Asha Rao ", phone: "98765 43210" } }));
    expect(ok.status).toBe(200);
    expect((await ok.json()).user).toMatchObject({ name: "Asha Rao", phone: "+919876543210", email: a.user.email });

    // An empty phone removes it; the e-mail never changes here.
    await mePATCH(req("/me", a.token, { method: "PATCH", body: { name: "Asha Rao", phone: "", email: "x@example.com" } }));
    expect(await db.user.findUnique({ where: { id: a.user.id } })).toMatchObject({ phone: null, email: a.user.email });
  });

  it("refuses to change the shared demo student", async () => {
    const user = await makeUser("demo-student@demo.invalid");
    const token = `access-${user.id}`;
    tokens.set(token, { id: user.id, email: user.email });
    const res = await mePATCH(req("/me", token, { method: "PATCH", body: { name: "Someone Else", phone: "" } }));
    expect(res.status).toBe(403);
    expect((await db.user.findUnique({ where: { id: user.id } })).name).toBe("Test Student");
  });
});

describe("purchase history", () => {
  it("lists only the student's own paid and refunded orders, newest first, with the coach and courses", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator, { courses: 2 });
    const a = await student();
    const b = await student();
    const order = async (who, status, paidAt, extra = {}) => {
      const o = await makePendingOrder(offer, { email: who.user.email });
      return db.order.update({ where: { id: o.id }, data: { status, userId: who.user.id, paidAt, ...extra } });
    };
    const older = await order(a, "PAID", new Date("2026-01-01"), { couponCode: "SAVE10", discountInr: 10_000, razorpayPaymentId: "pay_1" });
    const newer = await order(a, "REFUNDED", new Date("2026-03-01"));
    await order(a, "CREATED", null);
    await order(a, "FAILED", null);
    await order(b, "PAID", new Date("2026-02-01"));

    expect((await purchasesGET(req("/me/purchases", null))).status).toBe(401);
    const { purchases } = await (await purchasesGET(req("/me/purchases", a.token))).json();
    expect(purchases.map((p) => p.id)).toEqual([newer.id, older.id]);
    expect(purchases[1]).toMatchObject({ status: "PAID", title: offer.title, coach: creator.displayName, couponCode: "SAVE10", discountInr: 10_000, paymentId: "pay_1", amountInr: offer.priceInr });
    expect(purchases[1].courses).toHaveLength(2);
    expect(purchases[0].status).toBe("REFUNDED");
  });
});

describe("the affiliate screen", () => {
  it("shows only the student's own affiliate blocks, and saves where they are paid", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    await db.offer.update({ where: { id: offer.id }, data: { affiliatePercent: 20 } });
    const a = await student();
    const b = await student();
    const aff = await db.affiliate.create({ data: { creatorId: creator.id, userId: a.user.id, code: "ANNA1234" } });

    expect((await affiliateGET(req("/affiliate", null))).status).toBe(401);
    const { blocks } = await (await affiliateGET(req("/affiliate", a.token))).json();
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ id: aff.id, creatorName: creator.displayName, paused: false, clicks: 0, saleCount: 0, earned: 0, bank: null, upiId: "" });
    expect(blocks[0].links).toEqual([expect.objectContaining({ id: offer.id, percent: 20, path: expect.stringContaining("ANNA1234") })]);
    expect((await (await affiliateGET(req("/affiliate", b.token))).json()).blocks).toEqual([]);

    const put = (who, id, body) => affiliatePayPUT(req(`/affiliate/${id}/payment`, who.token, { method: "PUT", body }), ctx(id));
    expect((await put(b, aff.id, { upiId: "anna@okbank" })).status).toBe(404);

    const bad = await put(a, aff.id, { upiId: "not a upi" });
    expect(bad.status).toBe(400);
    expect((await bad.json()).fieldErrors.upiId).toBeTruthy();

    expect((await put(a, aff.id, { upiId: "anna@okbank" })).status).toBe(200);
    const after = (await (await affiliateGET(req("/affiliate", a.token))).json()).blocks[0];
    expect(after.upiId).toBe("anna@okbank");
  });
});

describe("certificates and achievements", () => {
  it("lists only the student's own certificates that are still valid, newest first", async () => {
    const { creator } = await makeCreator();
    const { courses } = await makeOffer(creator, { courses: 3 });
    const a = await student();
    const b = await student();
    const cert = (who, course, issuedAt, extra = {}) =>
      db.certificate.create({ data: { code: `CP-${course.id.slice(-8)}`, userId: who.user.id, courseId: course.id, studentName: "A", courseTitle: course.title, creatorName: creator.displayName, title: "Certificate", body: "", issuedAt, ...extra } });
    const older = await cert(a, courses[0], new Date("2026-01-01"));
    const newer = await cert(a, courses[1], new Date("2026-02-01"));
    await cert(a, courses[2], new Date("2026-03-01"), { revokedAt: new Date() });

    expect((await certificatesGET(req("/certificates", null))).status).toBe(401);
    const { certificates } = await (await certificatesGET(req("/certificates", a.token))).json();
    expect(certificates.map((c) => c.id)).toEqual([newer.id, older.id]);
    expect(certificates[0]).toMatchObject({ code: newer.code, path: `/certificates/${newer.code}`, courseTitle: courses[1].title, design: "violet" });
    expect((await (await certificatesGET(req("/certificates", b.token))).json()).certificates).toEqual([]);
  });

  it("returns the achievements blocks for the chosen period", async () => {
    const a = await student();
    expect((await achievementsGET(req("/achievements", null))).status).toBe(401);
    expect(await (await achievementsGET(req("/achievements?period=week", a.token))).json()).toEqual({ period: "week", blocks: [] });
    expect((await (await achievementsGET(req("/achievements?period=nonsense", a.token))).json()).period).toBe("all");
  });
});

describe("workshops", () => {
  beforeEach(resetDb);

  it("shows a buyer their sessions, with the meeting link only while a session is open", async () => {
    const { creator } = await makeCreator();
    const { offer } = await makeOffer(creator);
    const { user, token } = await student();
    const at = (min) => new Date(Date.now() + min * 60000);
    await db.workshop.create({
      data: {
        creatorId: creator.id,
        title: "Live class",
        meetingUrl: "https://zoom.example.test/j/1",
        startsAt: at(5),
        durationMin: 60,
        offers: { create: { offerId: offer.id } },
        occurrences: { create: [{ number: 1, startsAt: at(5), endsAt: at(65) }, { number: 2, startsAt: at(1500), endsAt: at(1560) }] },
      },
    });
    const call = async () => (await workshopsGET(new Request("http://x/api/mobile/v1/workshops", { headers: { authorization: `Bearer ${token}` } }))).json();

    expect((await call()).sessions).toEqual([]); // bought nothing yet
    const order = await makePendingOrder(offer, { email: user.email });
    await db.order.update({ where: { id: order.id }, data: { status: "PAID", userId: user.id } });

    expect((await call()).sessions.map((s) => s.joinUrl)).toEqual(["https://zoom.example.test/j/1", null]);
  });
});
