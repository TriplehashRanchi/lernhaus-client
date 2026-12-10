import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { cleanChannelFields, createChannel } from "@/lib/channels";
import { sendMessage, startConversation } from "@/lib/chat";
import { addComment, createPost, toggleLike } from "@/lib/community";
import { blockUser } from "@/lib/moderation";
import { CONFIRM_WORD, deleteAccountData, deleteBlocker, deleteSignIn } from "@/lib/account";
import { makeCreator, makeOffer, makePendingOrder, makeUser, resetDb } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const sign = async (path) => `https://signed.example/${path}`;

// A student who bought a course (a paid order), commented, liked, chatted with the coach and in a channel, and
// blocked someone; plus a second student whose things must stay.
async function setup() {
  const { user: coach, creator } = await makeCreator();
  const { offer, courses } = await makeOffer(creator);
  const course = courses?.[0] ?? (await db.course.findFirst({ where: { creatorId: creator.id } }));
  const student = await makeUser();
  const other = await makeUser();
  const order = await makePendingOrder(offer, { email: student.email });
  await db.order.update({ where: { id: order.id }, data: { status: "PAID", userId: student.id, paidAt: new Date() } });
  await db.enrollment.createMany({ data: [student, other].map((u) => ({ userId: u.id, courseId: course.id, orderId: u === student ? order.id : null })) });

  const post = await createPost({ creatorId: creator.id, body: "hello" });
  await addComment({ postId: post.id, userId: student.id, body: "mine" });
  await addComment({ postId: post.id, userId: other.id, body: "theirs" });
  await toggleLike({ postId: post.id, userId: student.id });
  const dm = await startConversation({ creatorId: creator.id, studentId: student.id, byUserId: student.id });
  await sendMessage({ scope: "dm", id: dm.id, userId: student.id, body: "", attachment: { path: `chat/dm/${dm.id}/a-notes.pdf`, name: "notes.pdf", size: 10 }, sign });
  await sendMessage({ scope: "dm", id: dm.id, userId: coach.id, body: "", attachment: { path: `chat/dm/${dm.id}/b-reply.pdf`, name: "reply.pdf", size: 10 }, sign });
  const fields = cleanChannelFields({ name: "Chat", visibility: "VISIBLE", messagesOn: true }).value;
  const channelId = (await createChannel({ creatorId: creator.id, groupId: "", fields, audience: { all: true, courseIds: [], userIds: [] } })).id;
  await sendMessage({ scope: "channel", id: channelId, userId: student.id, body: "hi all", sign });
  await sendMessage({ scope: "channel", id: channelId, userId: other.id, body: "hey", sign });
  await blockUser({ userId: student.id, targetId: other.id });
  return { coach, creator, student, other, order, post, dm, channelId };
}

describe("deleting your own account", () => {
  it("needs the word DELETE", async () => {
    const { student } = await setup();
    expect((await deleteAccountData(student, "")).error).toBeTruthy();
    expect((await deleteAccountData(student, "yes")).error).toBeTruthy();
    expect(await db.user.findUnique({ where: { id: student.id } })).not.toBeNull();
    expect(CONFIRM_WORD).toBe("DELETE");
  });

  it("removes the student and everything of theirs, keeps the order for the school, and leaves others alone", async () => {
    const { student, other, order, dm } = await setup();
    const res = await deleteAccountData(student, "delete");
    expect(res.ok).toBe(true);
    // Their files, and the coach's files in their direct chat, are handed back for removal from storage.
    expect(res.removedPaths.sort()).toEqual([`chat/dm/${dm.id}/a-notes.pdf`, `chat/dm/${dm.id}/b-reply.pdf`]);

    expect(await db.user.findUnique({ where: { id: student.id } })).toBeNull();
    for (const [model, where] of [
      ["enrollment", { userId: student.id }],
      ["postComment", { userId: student.id }],
      ["postLike", { userId: student.id }],
      ["chatMessage", { userId: student.id }],
      ["conversation", { studentId: student.id }],
      ["userBlock", { blockerId: student.id }],
    ]) {
      expect(await db[model].count({ where }), model).toBe(0);
    }
    // The order stays, unlinked, with what the school needs.
    const kept = await db.order.findUnique({ where: { id: order.id } });
    expect(kept).toMatchObject({ userId: null, status: "PAID", buyerEmail: student.email });
    // Nobody else loses anything.
    expect(await db.postComment.count({ where: { userId: other.id } })).toBe(1);
    expect(await db.chatMessage.count({ where: { userId: other.id } })).toBe(1);
    expect(await db.enrollment.count({ where: { userId: other.id } })).toBe(1);
  });

  it("is refused for a school's owner or team, an affiliate, an admin and the demo", async () => {
    const { coach, creator, student } = await setup();
    expect(await deleteBlocker(coach)).toMatch(/runs a school/);
    const member = await makeUser();
    await db.teamMember.create({ data: { creatorId: creator.id, email: member.email, userId: member.id, modules: ["community"], joinedAt: new Date() } });
    expect(await deleteBlocker(member)).toMatch(/runs a school/);
    await db.affiliate.create({ data: { creatorId: creator.id, userId: student.id, code: "ANN1" } });
    expect(await deleteBlocker(student)).toMatch(/affiliate/);
    expect((await deleteAccountData(student, "DELETE")).error).toMatch(/affiliate/);
    expect(await db.user.findUnique({ where: { id: student.id } })).not.toBeNull();
    expect(await deleteBlocker({ id: "x", email: "demo-student@demo.invalid" })).toMatch(/demo/);
    vi.stubEnv("ADMIN_EMAILS", "boss@example.test");
    expect(await deleteBlocker({ id: "y", email: "boss@example.test" })).toMatch(/admin/);
    vi.unstubAllEnvs();
    expect(await deleteBlocker(await makeUser())).toBeNull();
  });

  it("removes the sign-in, and only logs when that fails", async () => {
    const calls = [];
    const ok = { auth: { admin: { deleteUser: async (id) => (calls.push(id), { error: null }) } } };
    expect(await deleteSignIn("u1", ok)).toBe(true);
    expect(calls).toEqual(["u1"]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { auth: { admin: { deleteUser: async () => ({ error: new Error("down") }) } } };
    expect(await deleteSignIn("u2", broken)).toBe(false);
  });
});
