import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addMember, hasModule, listMembers, removeMember, schoolFor, staffRole, updateMember } from "@/lib/team";
import { cleanChannelFields, createChannel } from "@/lib/channels";
import { deleteMessage, loadMessages, openRoom, sendMessage, startConversation } from "@/lib/chat";
import { addComment, createPost, deleteComment, loadComments } from "@/lib/community";
import { addReply, askQuestion, getQuestion } from "@/lib/qna";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

describe("team: modules", () => {
  it("lets the owner use everything, an Admin everything, and a member only their modules", () => {
    expect(hasModule(null, "orders")).toBe(true);
    expect(hasModule({ modules: ["*"] }, "orders")).toBe(true);
    expect(hasModule({ modules: ["courses"] }, "orders")).toBe(false);
    expect(hasModule({ modules: ["courses"] }, "courses")).toBe(true);
  });
});

describe("team: adding people", () => {
  it("stores the email trimmed and lowercase, and the modules in menu order", async () => {
    const { user, creator } = await makeCreator();
    const res = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "  Pat@Example.TEST ", modules: ["orders", "courses"] });
    expect(res.ok).toBe(true);
    expect(res.member.email).toBe("pat@example.test");
    expect(res.member.modules).toEqual(["courses", "orders"]);
    const admin = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "sam@example.test", modules: ["*", "orders"] });
    expect(admin.member.modules).toEqual(["*"]);
  });

  it("refuses bad or taken emails and empty or unknown modules", async () => {
    const { user, creator } = await makeCreator();
    const other = await makeCreator();
    const add = (email, modules = ["courses"]) => addMember({ creatorId: creator.id, ownerEmail: user.email, email, modules });
    expect((await add("not-an-email")).error).toBeTruthy();
    expect((await add(user.email.toUpperCase())).error).toMatch(/your own/);
    expect((await add(other.user.email)).error).toMatch(/own school/);
    expect((await add("a@example.test", [])).error).toBeTruthy();
    expect((await add("a@example.test", ["payouts"])).error).toBeTruthy();
    process.env.ADMIN_EMAILS = "boss@example.test";
    expect((await add("boss@example.test")).error).toBeTruthy();
    delete process.env.ADMIN_EMAILS;
    expect((await add("demo-student@demo.invalid")).error).toBeTruthy();
    expect((await add("a@example.test")).ok).toBe(true);
    expect((await add("A@example.test")).error).toMatch(/already on your team/);
    const elsewhere = await addMember({ creatorId: other.creator.id, ownerEmail: other.user.email, email: "a@example.test", modules: ["*"] });
    expect(elsewhere.error).toMatch(/another school/);
  });

  it("changes and removes members only within the owner's own school", async () => {
    const { user, creator } = await makeCreator();
    const other = await makeCreator();
    const { member } = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "pat@example.test", modules: ["courses"] });
    expect((await updateMember({ creatorId: other.creator.id, id: member.id, modules: ["*"] })).error).toBeTruthy();
    expect((await updateMember({ creatorId: creator.id, id: member.id, modules: ["*"] })).ok).toBe(true);
    expect((await removeMember({ creatorId: other.creator.id, id: member.id })).error).toBeTruthy();
    expect(await listMembers(creator.id)).toHaveLength(1);
    expect((await removeMember({ creatorId: creator.id, id: member.id })).ok).toBe(true);
    expect(await listMembers(creator.id)).toHaveLength(0);
  });
});

describe("team: the name given when inviting", () => {
  it("keeps a given name, refuses a silly one, and allows none", async () => {
    const { user, creator } = await makeCreator();
    const add = (email, name) => addMember({ creatorId: creator.id, ownerEmail: user.email, email, name, modules: ["leads"] });
    expect((await add("a@example.test", "  Asha Rao ")).member.name).toBe("Asha Rao");
    expect((await add("b@example.test", "")).member.name).toBeNull();
    expect((await add("c@example.test")).member.name).toBeNull();
    expect((await add("d@example.test", "A")).error).toBeTruthy();
  });

  it("gives the name to their account on first sign-in, but never over a name they already have", async () => {
    const { user, creator } = await makeCreator();
    await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "new@example.test", name: "Asha Rao", modules: ["leads"] });
    await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "old@example.test", name: "Typed Name", modules: ["leads"] });
    const fresh = await db.user.create({ data: { id: crypto.randomUUID(), email: "new@example.test" } });
    const known = await makeUser("old@example.test");
    await schoolFor(fresh.id, fresh.email);
    await schoolFor(known.id, known.email);
    expect((await db.user.findUnique({ where: { id: fresh.id } })).name).toBe("Asha Rao");
    expect((await db.user.findUnique({ where: { id: known.id } })).name).toBe("Test Student");
  });
});

describe("team: which school someone runs", () => {
  it("finds the owner's school, ties an invite to the account on first sign-in, and forgets a removed member", async () => {
    const { user, creator } = await makeCreator();
    expect(await schoolFor(user.id, user.email)).toMatchObject({ creator: { id: creator.id }, member: null });

    const { member } = await addMember({ creatorId: creator.id, ownerEmail: user.email, email: "pat@example.test", modules: ["courses"] });
    const pat = await makeUser("pat@example.test");
    const found = await schoolFor(pat.id, " Pat@Example.test ");
    expect(found.creator.id).toBe(creator.id);
    expect(found.member.modules).toEqual(["courses"]);
    const row = await db.teamMember.findUnique({ where: { id: member.id } });
    expect(row.userId).toBe(pat.id);
    expect(row.joinedAt).toBeInstanceOf(Date);
    // Later sign-ins find them by account.
    expect((await schoolFor(pat.id, null)).creator.id).toBe(creator.id);

    await removeMember({ creatorId: creator.id, id: member.id });
    expect(await schoolFor(pat.id, pat.email)).toBeNull();
    const stranger = await makeUser();
    expect(await schoolFor(stranger.id, stranger.email)).toBeNull();
  });

  it("gives community standing to the owner and to members who have Community", async () => {
    const { user, creator } = await makeCreator();
    const withCommunity = await makeUser("c@example.test");
    const without = await makeUser("n@example.test");
    const student = await makeUser();
    await addMember({ creatorId: creator.id, ownerEmail: user.email, email: withCommunity.email, modules: ["community"] });
    await addMember({ creatorId: creator.id, ownerEmail: user.email, email: without.email, modules: ["courses"] });
    await schoolFor(withCommunity.id, withCommunity.email);
    await schoolFor(without.id, without.email);
    expect(await staffRole(user.id, creator.id)).toBe("owner");
    expect(await staffRole(withCommunity.id, creator.id)).toBe("member");
    expect(await staffRole(without.id, creator.id)).toBeNull();
    expect(await staffRole(student.id, creator.id)).toBeNull();
    const other = await makeCreator();
    expect(await staffRole(withCommunity.id, other.creator.id)).toBeNull();
  });
});

// A school with one course and an enrolled student, plus a member who has joined with the given modules.
async function school(modules) {
  const { user: owner, creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "team-course", title: "Course", status: "PUBLISHED" } });
  const section = await db.module.create({ data: { courseId: course.id, title: "S", position: 0, lessons: { create: [{ title: "L", position: 0, type: "TEXT" }] } }, include: { lessons: true } });
  const student = await makeUser();
  await db.enrollment.create({ data: { userId: student.id, courseId: course.id } });
  const mate = await db.user.create({ data: { id: crypto.randomUUID(), email: "mate@example.test", name: "Riya Team" } });
  await addMember({ creatorId: creator.id, ownerEmail: owner.email, email: mate.email, modules });
  await schoolFor(mate.id, mate.email);
  return { owner, creator, course, lessonId: section.lessons[0].id, student, mate };
}

const sign = async (path) => `https://signed.example/${path}`;

describe("team: chat, comments and questions", () => {
  it("lets a member with Community write and moderate in chat under their own name with a Team tag", async () => {
    const t = await school(["community"]);
    const fields = cleanChannelFields({ name: "Chat", visibility: "VISIBLE", messagesOn: true, studentsCanWrite: true }).value;
    const channelId = (await createChannel({ creatorId: t.creator.id, groupId: "", fields, audience: { all: true, courseIds: [], userIds: [] } })).id;
    expect((await openRoom({ scope: "channel", id: channelId, userId: t.mate.id })).role).toBe("creator");
    const studentMsg = await sendMessage({ scope: "channel", id: channelId, userId: t.student.id, body: "hi", sign });
    const mateMsg = await sendMessage({ scope: "channel", id: channelId, userId: t.mate.id, body: "welcome", sign });
    expect(mateMsg.message.sender).toMatchObject({ isCreator: true, isTeam: true, name: "Riya Team" });
    expect((await deleteMessage({ messageId: studentMsg.message.id, userId: t.mate.id })).ok).toBe(true);
    const seen = await loadMessages({ scope: "channel", id: channelId, userId: t.student.id, sign });
    expect(seen.messages.find((m) => m.id === mateMsg.message.id).sender.isTeam).toBe(true);

    const dm = await startConversation({ creatorId: t.creator.id, studentId: t.student.id, byUserId: t.mate.id });
    expect(dm.ok).toBe(true);
    const room = await openRoom({ scope: "dm", id: dm.id, userId: t.mate.id });
    expect(room.role).toBe("creator");
  });

  it("refuses chat and moderation to a member without Community", async () => {
    const t = await school(["courses"]);
    const fields = cleanChannelFields({ name: "Chat", visibility: "VISIBLE", messagesOn: true, studentsCanWrite: true }).value;
    const channelId = (await createChannel({ creatorId: t.creator.id, groupId: "", fields, audience: { all: true, courseIds: [], userIds: [] } })).id;
    expect(await openRoom({ scope: "channel", id: channelId, userId: t.mate.id })).toBeNull();
    expect((await startConversation({ creatorId: t.creator.id, studentId: t.student.id, byUserId: t.mate.id })).error).toBeTruthy();
    const post = await createPost({ creatorId: t.creator.id, body: "hello" });
    const postId = post.id ?? post.post?.id;
    const c = await addComment({ postId, userId: t.student.id, body: "nice" });
    expect((await deleteComment({ commentId: c.id, userId: t.mate.id })).error).toBeTruthy();
  });

  it("labels a member's comment with Team and lets them delete students' comments", async () => {
    const t = await school(["*"]);
    const post = await createPost({ creatorId: t.creator.id, body: "hello" });
    const postId = post.id ?? post.post?.id;
    const c = await addComment({ postId, userId: t.student.id, body: "nice" });
    await addComment({ postId, userId: t.mate.id, body: "thanks!" });
    const { comments } = await loadComments({ postId, userId: t.student.id });
    expect(comments.find((x) => x.body === "thanks!")).toMatchObject({ byCreator: true, byTeam: true, authorName: "Riya Team" });
    expect((await deleteComment({ commentId: c.id, userId: t.mate.id })).ok).toBe(true);
  });

  it("lets a member with Courses answer questions under their own name", async () => {
    const t = await school(["courses"]);
    const q = await askQuestion({ userId: t.student.id, lessonId: t.lessonId, title: "How?", body: "<p>Tell me</p>" });
    expect((await addReply({ userId: t.mate.id, questionId: q.id, body: "Like this" })).ok).toBe(true);
    const seen = await getQuestion({ userId: t.student.id, questionId: q.id });
    expect(seen.replies[0].author).toMatchObject({ name: "Riya Team", isTeam: true });
    const asMate = await getQuestion({ userId: t.mate.id, questionId: q.id });
    expect(asMate.me).toMatchObject({ name: "Riya Team", isTeam: true });
  });
});
