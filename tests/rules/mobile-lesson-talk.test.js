import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";
import { GET as commentsGET, POST as commentPOST } from "@/app/api/mobile/v1/lessons/[id]/comments/route";
import { DELETE as commentDELETE } from "@/app/api/mobile/v1/lesson-comments/[id]/route";
import { GET as questionsGET, POST as askPOST } from "@/app/api/mobile/v1/lessons/[id]/questions/route";
import { GET as questionGET, DELETE as questionDELETE } from "@/app/api/mobile/v1/questions/[id]/route";
import { POST as replyPOST } from "@/app/api/mobile/v1/questions/[id]/replies/route";
import { DELETE as replyDELETE } from "@/app/api/mobile/v1/question-replies/[id]/route";

// The phone app's lesson comments and Q&A: the website's rules (lib/comments.js, lib/qna.js) decide who reads and
// writes; only students who can open the lesson see anything. Supabase and the file store are simple stand-ins.

const tokens = new Map(); // access token -> { id, email }
const uploaded = [];
const deleted = [];

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: {
      getUser: async (token) => {
        const u = tokens.get(token);
        return u ? { data: { user: { id: u.id, email: u.email, user_metadata: {} } }, error: null } : { data: { user: null }, error: new Error("bad token") };
      },
    },
  }),
}));
vi.mock("@/lib/r2", () => ({
  putPublic: async (key) => (uploaded.push(key), `https://public.example.test/${key}`),
  deletePublicUrls: async (urls) => void deleted.push(...urls),
  signedDownloadUrl: async (path) => `https://files.example.test/${path}?signed=1`,
  deletePrivate: async () => {},
}));

afterAll(() => db.$disconnect());

beforeEach(async () => {
  await resetDb();
  tokens.clear();
  uploaded.length = 0;
  deleted.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

async function student(name = "Asha") {
  const user = await makeUser();
  await db.user.update({ where: { id: user.id }, data: { name } });
  const token = `access-${user.id}`;
  tokens.set(token, { id: user.id, email: user.email });
  return { user, token };
}

const req = (path, token, { method = "GET", body } = {}) =>
  new Request(`http://localhost/api/mobile/v1${path}`, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
const ctx = (id) => ({ params: Promise.resolve({ id }) });

// A course with an open lesson and one that opens after 7 days; two enrolled students and one of nobody.
async function school() {
  const { creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: `c-${randomUUID().slice(0, 8)}`, title: "Light", status: "PUBLISHED" } });
  const one = await db.module.create({ data: { courseId: course.id, title: "Seeing light", position: 0, dripAfterDays: 0 } });
  const two = await db.module.create({ data: { courseId: course.id, title: "Later", position: 1, dripAfterDays: 7 } });
  const lesson = await db.lesson.create({ data: { moduleId: one.id, title: "Notes", type: "TEXT", position: 0 } });
  const locked = await db.lesson.create({ data: { moduleId: two.id, title: "Thirds", type: "TEXT", position: 0 } });
  const a = await student("Asha");
  const b = await student("Bala");
  const outsider = await student("Out");
  for (const s of [a, b]) await db.enrollment.create({ data: { userId: s.user.id, courseId: course.id } });
  return { lesson, locked, a, b, outsider };
}

// A 1×1 PNG.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

describe("lesson comments", () => {
  it("need a token, and only students who can open the lesson read or write them", async () => {
    const { lesson, locked, a, outsider } = await school();
    expect((await commentsGET(req(`/lessons/${lesson.id}/comments`), ctx(lesson.id))).status).toBe(401);
    expect((await commentsGET(req(`/lessons/${lesson.id}/comments`, outsider.token), ctx(lesson.id))).status).toBe(404);
    expect((await commentPOST(req(`/lessons/${lesson.id}/comments`, outsider.token, { method: "POST", body: { body: "Hi" } }), ctx(lesson.id))).status).toBe(400);
    expect((await commentsGET(req(`/lessons/${locked.id}/comments`, a.token), ctx(locked.id))).status).toBe(404);
    expect(await db.lessonComment.count()).toBe(0);
  });

  it("a student comments, another replies, and each removes only their own", async () => {
    const { lesson, a, b } = await school();
    const empty = await commentPOST(req(`/lessons/${lesson.id}/comments`, a.token, { method: "POST", body: { body: "   " } }), ctx(lesson.id));
    expect(empty.status).toBe(400);

    const made = await commentPOST(req(`/lessons/${lesson.id}/comments`, a.token, { method: "POST", body: { body: "Great lesson" } }), ctx(lesson.id));
    expect(made.status).toBe(201);
    const { id } = await made.json();
    const reply = await commentPOST(req(`/lessons/${lesson.id}/comments`, b.token, { method: "POST", body: { body: "Agreed", parentId: id } }), ctx(lesson.id));
    expect(reply.status).toBe(201);

    const list = await (await commentsGET(req(`/lessons/${lesson.id}/comments`, b.token), ctx(lesson.id))).json();
    expect(list.total).toBe(1);
    expect(list.me.name).toBe("Bala");
    const [first] = list.comments;
    expect(first).toMatchObject({ body: "Great lesson", canRemove: false, author: { name: "Asha" } });
    expect(first.replies).toHaveLength(1);
    expect(first.replies[0]).toMatchObject({ body: "Agreed", canRemove: true });
    expect(JSON.stringify(list)).not.toContain("@example.test"); // no emails

    expect((await commentDELETE(req(`/lesson-comments/${id}`, b.token, { method: "DELETE" }), ctx(id))).status).toBe(403);
    expect((await commentDELETE(req(`/lesson-comments/${id}`, a.token, { method: "DELETE" }), ctx(id))).status).toBe(200);
    expect(await db.lessonComment.count()).toBe(0); // the reply went with it
  });
});

describe("lesson questions", () => {
  it("only students who can open the lesson read or ask", async () => {
    const { lesson, locked, a, outsider } = await school();
    expect((await questionsGET(req(`/lessons/${lesson.id}/questions`), ctx(lesson.id))).status).toBe(401);
    expect((await questionsGET(req(`/lessons/${lesson.id}/questions`, outsider.token), ctx(lesson.id))).status).toBe(404);
    expect((await askPOST(req(`/lessons/${lesson.id}/questions`, outsider.token, { method: "POST", body: { title: "Hi" } }), ctx(lesson.id))).status).toBe(400);
    expect((await askPOST(req(`/lessons/${locked.id}/questions`, a.token, { method: "POST", body: { title: "Hi" } }), ctx(locked.id))).status).toBe(400);
    expect(await db.lessonQuestion.count()).toBe(0);
  });

  it("asks with a title, plain text and a picture; the text comes back with its lines", async () => {
    const { lesson, a, b } = await school();
    const untitled = await askPOST(req(`/lessons/${lesson.id}/questions`, a.token, { method: "POST", body: { title: " ", text: "Why?" } }), ctx(lesson.id));
    expect(untitled.status).toBe(400);
    expect((await untitled.json()).field).toBe("title");
    const badPicture = await askPOST(req(`/lessons/${lesson.id}/questions`, a.token, { method: "POST", body: { title: "Light", image: "bm90IGFuIGltYWdl" } }), ctx(lesson.id));
    expect(badPicture.status).toBe(400);
    expect(uploaded).toHaveLength(0);

    const made = await askPOST(
      req(`/lessons/${lesson.id}/questions`, a.token, { method: "POST", body: { title: "Which light?", text: "Morning or evening?\n\n<b>Thanks</b>", image: PNG } }),
      ctx(lesson.id)
    );
    expect(made.status).toBe(201);
    const { id } = await made.json();
    const saved = await db.lessonQuestion.findUnique({ where: { id } });
    expect(saved.body).not.toContain("<b>"); // typed text is stored safely
    expect(saved.imageUrl).toMatch(/^https:\/\/public\.example\.test\/.+\/question-\d+\.png$/);

    const list = await (await questionsGET(req(`/lessons/${lesson.id}/questions`, b.token), ctx(lesson.id))).json();
    expect(list.total).toBe(1);
    expect(list.questions[0]).toMatchObject({ id, title: "Which light?", answered: false, replies: 0, canRemove: false });

    const one = await (await questionGET(req(`/questions/${id}`, b.token), ctx(id))).json();
    expect(one.question.text).toBe("Morning or evening?\n\n<b>Thanks</b>");
    expect(one.question.body).toBeUndefined();
    expect(one.canReply).toBe(false);
  });

  it("takes formatted text from the app's editor, cleaned like the website's, and gives it back formatted", async () => {
    const { lesson, a } = await school();
    const html = '<p><strong>Bold</strong> and <em>italic</em></p><ul><li>One</li></ul><script>alert(1)</script><p onclick="x()">Hi <a href="javascript:alert(1)">bad</a></p>';
    const made = await askPOST(req(`/lessons/${lesson.id}/questions`, a.token, { method: "POST", body: { title: "Formatted", body: html } }), ctx(lesson.id));
    expect(made.status).toBe(201);
    const { id } = await made.json();
    const reply = await replyPOST(req(`/questions/${id}/replies`, a.token, { method: "POST", body: { body: "<ol><li><b>Step</b></li></ol>" } }), ctx(id));
    expect(reply.status).toBe(201);

    const one = await (await questionGET(req(`/questions/${id}`, a.token), ctx(id))).json();
    expect(one.question.html).toContain("<strong>Bold</strong>");
    expect(one.question.html).toContain("<li>One</li>");
    expect(one.question.html).not.toMatch(/script|onclick|javascript:/);
    expect(one.question.text).toContain("Bold and italic");
    expect(one.replies[0].html).toContain("<ol>");

    // An editor with nothing in it counts as empty.
    const empty = await replyPOST(req(`/questions/${id}/replies`, a.token, { method: "POST", body: { body: "<p></p>" } }), ctx(id));
    expect(empty.status).toBe(400);
  });

  it("only the asker (or the creator) replies; people remove what they wrote, with its picture", async () => {
    const { lesson, a, b, outsider } = await school();
    const { id } = await (await askPOST(req(`/lessons/${lesson.id}/questions`, a.token, { method: "POST", body: { title: "Help" } }), ctx(lesson.id))).json();

    expect((await replyPOST(req(`/questions/${id}/replies`, b.token, { method: "POST", body: { text: "Me too" } }), ctx(id))).status).toBe(400);
    expect((await questionGET(req(`/questions/${id}`, outsider.token), ctx(id))).status).toBe(404);
    expect((await replyPOST(req(`/questions/${id}/replies`, a.token, { method: "POST", body: { text: "" } }), ctx(id))).status).toBe(400);

    const made = await replyPOST(req(`/questions/${id}/replies`, a.token, { method: "POST", body: { text: "Solved it", image: PNG } }), ctx(id));
    expect(made.status).toBe(201);
    const { id: replyId } = await made.json();
    const one = await (await questionGET(req(`/questions/${id}`, a.token), ctx(id))).json();
    expect(one.canReply).toBe(true);
    expect(one.replies).toHaveLength(1);
    expect(one.replies[0]).toMatchObject({ text: "Solved it", fromCreator: false, canRemove: true });
    const picture = one.replies[0].imageUrl;

    expect((await replyDELETE(req(`/question-replies/${replyId}`, b.token, { method: "DELETE" }), ctx(replyId))).status).toBe(403);
    expect((await replyDELETE(req(`/question-replies/${replyId}`, a.token, { method: "DELETE" }), ctx(replyId))).status).toBe(200);
    expect(deleted).toEqual([picture]);

    expect((await questionDELETE(req(`/questions/${id}`, b.token, { method: "DELETE" }), ctx(id))).status).toBe(403);
    expect((await questionDELETE(req(`/questions/${id}`, a.token, { method: "DELETE" }), ctx(id))).status).toBe(200);
    expect(await db.lessonQuestion.count()).toBe(0);
  });
});
