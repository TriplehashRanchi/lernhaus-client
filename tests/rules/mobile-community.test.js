import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { createPost } from "@/lib/community";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";
import { GET as menuGET } from "@/app/api/mobile/v1/community/menu/route";
import { GET as feedGET } from "@/app/api/mobile/v1/community/feed/route";
import { GET as channelGET } from "@/app/api/mobile/v1/community/channels/[id]/route";
import { GET as postGET } from "@/app/api/mobile/v1/community/posts/[id]/route";
import { POST as likePOST } from "@/app/api/mobile/v1/community/posts/[id]/like/route";
import { POST as viewPOST } from "@/app/api/mobile/v1/community/posts/[id]/view/route";
import { GET as commentsGET, POST as commentPOST } from "@/app/api/mobile/v1/community/posts/[id]/comments/route";
import { DELETE as commentDELETE } from "@/app/api/mobile/v1/community/comments/[id]/route";
import { GET as inboxGET } from "@/app/api/mobile/v1/community/inbox/route";
import { POST as conversationPOST } from "@/app/api/mobile/v1/community/conversations/route";
import { GET as chatGET, POST as chatPOST } from "@/app/api/mobile/v1/community/chat/[scope]/[id]/route";
import { POST as uploadPOST } from "@/app/api/mobile/v1/community/chat/[scope]/[id]/upload/route";
import { POST as readPOST } from "@/app/api/mobile/v1/community/chat/[scope]/[id]/read/route";
import { GET as liveGET } from "@/app/api/mobile/v1/community/live/route";
import { PATCH as messagePATCH, DELETE as messageDELETE } from "@/app/api/mobile/v1/community/messages/[id]/route";
import { GET as reasonsGET, POST as reportPOST } from "@/app/api/mobile/v1/community/reports/route";
import { GET as blocksGET, POST as blockPOST } from "@/app/api/mobile/v1/community/blocks/route";
import { DELETE as unblockDELETE } from "@/app/api/mobile/v1/community/blocks/[id]/route";

// The phone app's community: a student sees only the posts and channels of the schools they learn from, and the
// website's rules decide what they may like, comment on and delete. Supabase is replaced by a simple stand-in.

const tokens = new Map(); // access token -> { id, email }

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
  signedDownloadUrl: async (path) => `https://files.example.test/${path}?signed=1`,
  signedUploadUrl: async (path) => `https://upload.example.test/${path}`,
  headPrivate: async (path) => (path.endsWith("missing.pdf") ? null : { size: 1234 }),
  deletePrivate: async () => {},
}));
vi.mock("@/lib/realtime", async (original) => ({ ...(await original()), notifyRealtime: async () => {} }));

afterAll(() => db.$disconnect());

beforeEach(async () => {
  await resetDb();
  tokens.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

async function student() {
  const user = await makeUser();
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

// A school with one course and one enrolled student, plus a student of nobody.
async function school() {
  const { creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: `c-${randomUUID().slice(0, 8)}`, title: "Course", status: "PUBLISHED" } });
  const a = await student();
  await db.enrollment.create({ data: { userId: a.user.id, courseId: course.id } });
  const outsider = await student();
  return { creator, course, a, outsider };
}

describe("the community feed", () => {
  it("needs a token, and shows a student only their school's posts", async () => {
    const { creator, a, outsider } = await school();
    const { creator: other } = await makeCreator();
    await createPost({ creatorId: creator.id, body: "Hello class" });
    await createPost({ creatorId: other.id, body: "Not yours" });
    await createPost({ creatorId: creator.id, body: "Later", publishAt: new Date(Date.now() + 3600_000) });

    expect((await feedGET(req("/community/feed"))).status).toBe(401);
    const mine = await (await feedGET(req("/community/feed", a.token))).json();
    expect(mine.posts.map((p) => p.body)).toEqual(["Hello class"]);
    const none = await (await feedGET(req("/community/feed", outsider.token))).json();
    expect(none.posts).toEqual([]);
  });

  it("opens a post for its students only", async () => {
    const { creator, a, outsider } = await school();
    const post = await createPost({ creatorId: creator.id, body: "Hi" });
    expect((await postGET(req("/x", a.token), ctx(post.id))).status).toBe(200);
    expect((await postGET(req("/x", outsider.token), ctx(post.id))).status).toBe(404);
  });
});

describe("the community menu and channels", () => {
  it("lists only visible channels the student is in, and opens them", async () => {
    const { creator, a, outsider } = await school();
    const open = await db.channel.create({ data: { creatorId: creator.id, name: "General", visibility: "VISIBLE", messagesOn: true } });
    await db.channel.create({ data: { creatorId: creator.id, name: "Secret" } }); // hidden
    await createPost({ creatorId: creator.id, body: "In general", channelId: open.id });

    const menu = await (await menuGET(req("/community/menu", a.token))).json();
    expect(menu.menus).toHaveLength(1);
    expect(menu.menus[0].ungrouped.map((c) => c.name)).toEqual(["General"]);
    expect(menu.unread).toMatchObject({ dm: 0 });

    const page = await (await channelGET(req("/x", a.token), ctx(open.id))).json();
    expect(page.channel).toMatchObject({ name: "General", feedOn: true, messagesOn: true, members: 2 }); // the creator and the student
    expect(page.posts.map((p) => p.body)).toEqual(["In general"]);
    expect((await channelGET(req("/x", outsider.token), ctx(open.id))).status).toBe(404);
    // A channel's posts stay out of the main feed.
    expect((await (await feedGET(req("/community/feed", a.token))).json()).posts).toEqual([]);
  });
});

describe("likes, views and comments", () => {
  it("likes and unlikes, and counts a view", async () => {
    const { creator, a, outsider } = await school();
    const post = await createPost({ creatorId: creator.id, body: "Hi" });
    expect(await (await likePOST(req("/x", a.token, { method: "POST" }), ctx(post.id))).json()).toEqual({ liked: true, likes: 1 });
    expect(await (await likePOST(req("/x", a.token, { method: "POST" }), ctx(post.id))).json()).toEqual({ liked: false, likes: 0 });
    expect((await likePOST(req("/x", outsider.token, { method: "POST" }), ctx(post.id))).status).toBe(403);
    await viewPOST(req("/x", a.token, { method: "POST" }), ctx(post.id));
    await viewPOST(req("/x", a.token, { method: "POST" }), ctx(post.id));
    expect(await db.postView.count({ where: { postId: post.id } })).toBe(1);
  });

  it("adds, lists and deletes a comment, but not someone else's", async () => {
    const { creator, course, a, outsider } = await school();
    const b = await student();
    await db.enrollment.create({ data: { userId: b.user.id, courseId: course.id } });
    const post = await createPost({ creatorId: creator.id, body: "Hi" });

    expect((await commentPOST(req("/x", a.token, { method: "POST", body: { body: "  " } }), ctx(post.id))).status).toBe(400);
    expect((await commentPOST(req("/x", outsider.token, { method: "POST", body: { body: "Hey" } }), ctx(post.id))).status).toBe(403);
    const added = await (await commentPOST(req("/x", a.token, { method: "POST", body: { body: "Nice" } }), ctx(post.id))).json();
    expect(added.comments).toBe(1);

    const list = await (await commentsGET(req("/x", b.token), ctx(post.id))).json();
    expect(list.comments).toHaveLength(1);
    expect(list.comments[0]).toMatchObject({ body: "Nice", canDelete: false });
    expect((await commentsGET(req("/x", outsider.token), ctx(post.id))).status).toBe(404);

    expect((await commentDELETE(req("/x", b.token, { method: "DELETE" }), ctx(added.id))).status).toBe(403);
    expect(await (await commentDELETE(req("/x", a.token, { method: "DELETE" }), ctx(added.id))).json()).toEqual({ comments: 0 });
  });

  it("refuses a comment when comments are off", async () => {
    const { creator, a } = await school();
    const post = await createPost({ creatorId: creator.id, body: "Hi" });
    await db.post.update({ where: { id: post.id }, data: { commentsOff: true } });
    expect((await commentPOST(req("/x", a.token, { method: "POST", body: { body: "Hey" } }), ctx(post.id))).status).toBe(403);
  });
});

describe("messages", () => {
  const chat = (scope, id) => ({ params: Promise.resolve({ scope, id }) });

  it("lists the school in the inbox, starts the conversation, and sends and reads messages", async () => {
    const { creator, a, outsider } = await school();
    const inbox = await (await inboxGET(req("/community/inbox", a.token))).json();
    expect(inbox.conversations).toHaveLength(1);
    expect(inbox.conversations[0]).toMatchObject({ id: null, creatorId: creator.id });

    expect((await conversationPOST(req("/x", outsider.token, { method: "POST", body: { creatorId: creator.id } }))).status).toBe(403);
    const { id } = await (await conversationPOST(req("/x", a.token, { method: "POST", body: { creatorId: creator.id } }))).json();
    expect(id).toBeTruthy();

    const sent = await (await chatPOST(req("/x", a.token, { method: "POST", body: { body: "Hello teacher" } }), chat("dm", id))).json();
    expect(sent.message).toMatchObject({ body: "Hello teacher", mine: true });
    const page = await (await chatGET(req("/x", a.token), chat("dm", id))).json();
    expect(page.messages.map((m) => m.body)).toEqual(["Hello teacher"]);
    expect(page.room).toMatchObject({ canWrite: true });
    expect(page.title.name).toBeTruthy();
    expect((await readPOST(req("/x", a.token, { method: "POST" }), chat("dm", id))).status).toBe(200);

    // Nobody else can open it.
    expect((await chatGET(req("/x", outsider.token), chat("dm", id))).status).toBe(404);
    expect((await chatPOST(req("/x", outsider.token, { method: "POST", body: { body: "Hi" } }), chat("dm", id))).status).toBe(403);
  });

  it("edits and deletes only the student's own messages", async () => {
    const { creator, course, a } = await school();
    const b = await student();
    await db.enrollment.create({ data: { userId: b.user.id, courseId: course.id } });
    const room = await db.channel.create({ data: { creatorId: creator.id, name: "Chat", visibility: "VISIBLE", feedOn: false, messagesOn: true } });
    const { message } = await (await chatPOST(req("/x", a.token, { method: "POST", body: { body: "First" } }), chat("channel", room.id))).json();

    expect((await messagePATCH(req("/x", b.token, { method: "PATCH", body: { body: "Hacked" } }), ctx(message.id))).status).toBe(403);
    const edited = await (await messagePATCH(req("/x", a.token, { method: "PATCH", body: { body: "First!" } }), ctx(message.id))).json();
    expect(edited.message).toMatchObject({ body: "First!", edited: true });
    expect((await messageDELETE(req("/x", b.token, { method: "DELETE" }), ctx(message.id))).status).toBe(403);
    expect((await messageDELETE(req("/x", a.token, { method: "DELETE" }), ctx(message.id))).status).toBe(200);
    const page = await (await chatGET(req("/x", b.token), chat("channel", room.id))).json();
    expect(page.messages[0]).toMatchObject({ deleted: true, body: "" });
  });

  it("follows the channel's 'only the creator writes' setting", async () => {
    const { creator, a } = await school();
    const room = await db.channel.create({ data: { creatorId: creator.id, name: "News", visibility: "VISIBLE", messagesOn: true, studentsCanWrite: false } });
    const page = await (await chatGET(req("/x", a.token), chat("channel", room.id))).json();
    expect(page.room.canWrite).toBe(false);
    expect((await chatPOST(req("/x", a.token, { method: "POST", body: { body: "Hi" } }), chat("channel", room.id))).status).toBe(403);
    expect((await uploadPOST(req("/x", a.token, { method: "POST", body: { name: "a.pdf", size: 10 } }), chat("channel", room.id))).status).toBe(403);
  });

  it("sends a file: an upload address first, then the message with the file", async () => {
    const { creator, a } = await school();
    const { id } = await (await conversationPOST(req("/x", a.token, { method: "POST", body: { creatorId: creator.id } }))).json();
    expect((await uploadPOST(req("/x", a.token, { method: "POST", body: { name: "virus.exe", size: 10 } }), chat("dm", id))).status).toBe(400);
    const up = await (await uploadPOST(req("/x", a.token, { method: "POST", body: { name: "notes.pdf", size: 1234 } }), chat("dm", id))).json();
    expect(up.path.startsWith(`chat/dm/${id}/`)).toBe(true);
    expect(up.contentType).toBe("application/pdf");

    const sent = await (await chatPOST(req("/x", a.token, { method: "POST", body: { body: "", attachment: { path: up.path, name: "notes.pdf" } } }), chat("dm", id))).json();
    expect(sent.message.attachment).toMatchObject({ name: "notes.pdf", size: 1234, kind: "file" });
    // A file from somewhere else is refused.
    expect((await chatPOST(req("/x", a.token, { method: "POST", body: { attachment: { path: "chat/dm/other/x.pdf", name: "x.pdf" } } }), chat("dm", id))).status).toBe(403);
    expect((await chatPOST(req("/x", a.token, { method: "POST", body: { attachment: { path: `chat/dm/${id}/missing.pdf`, name: "missing.pdf" } } }), chat("dm", id))).status).toBe(400);
  });
});

describe("live chat signals", () => {
  it("gives a signed-in student their own topic, and nothing without a token", async () => {
    const a = await student();
    expect((await liveGET(req("/community/live"))).status).toBe(401);
    const live = await (await liveGET(req("/community/live", a.token))).json();
    expect(live.userTopic).toBe(`chat-user-${a.user.id}`);
  });
});

describe("reporting and blocking", () => {
  it("reports a post and a comment to the school, and blocks and unblocks a fellow student", async () => {
    const { creator, course, a } = await school();
    const b = await student();
    await db.enrollment.create({ data: { userId: b.user.id, courseId: course.id } });
    const post = await createPost({ creatorId: creator.id, body: "Hello" });
    await commentPOST(req("/x", b.token, { method: "POST", body: { body: "rude" } }), ctx(post.id));
    const [comment] = (await (await commentsGET(req("/x", a.token), ctx(post.id))).json()).comments;
    expect(comment).toMatchObject({ authorId: b.user.id, mine: false });

    expect((await reportPOST(req("/community/reports", null, { method: "POST", body: {} }))).status).toBe(401);
    expect((await (await reasonsGET(req("/community/reports", a.token))).json()).reasons.length).toBeGreaterThan(3);
    expect((await reportPOST(req("/community/reports", a.token, { method: "POST", body: { kind: "POST", targetId: post.id, reason: "spam" } }))).status).toBe(200);
    expect((await reportPOST(req("/community/reports", a.token, { method: "POST", body: { kind: "COMMENT", targetId: comment.id, reason: "harassment", details: "mean" } }))).status).toBe(200);
    expect((await reportPOST(req("/community/reports", a.token, { method: "POST", body: { kind: "POST", targetId: post.id, reason: "made-up" } }))).status).toBe(400);
    expect(await db.report.count({ where: { creatorId: creator.id } })).toBe(2);

    expect((await blockPOST(req("/community/blocks", a.token, { method: "POST", body: { userId: b.user.id } }))).status).toBe(200);
    expect((await (await commentsGET(req("/x", a.token), ctx(post.id))).json()).comments).toHaveLength(0);
    const list = await (await blocksGET(req("/community/blocks", a.token))).json();
    expect(list.people.map((p) => p.id)).toEqual([b.user.id]);
    // The creator cannot be blocked.
    expect((await blockPOST(req("/community/blocks", a.token, { method: "POST", body: { userId: creator.userId } }))).status).toBe(400);

    expect((await unblockDELETE(req("/x", a.token, { method: "DELETE" }), ctx(b.user.id))).status).toBe(200);
    expect((await (await commentsGET(req("/x", a.token), ctx(post.id))).json()).comments).toHaveLength(1);
  });
});
