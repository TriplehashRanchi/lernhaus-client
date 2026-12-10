import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { cleanChannelFields, createChannel } from "@/lib/channels";
import { loadMessages, sendMessage } from "@/lib/chat";
import { addComment, createPost, loadComments } from "@/lib/community";
import { blockUser, countOpenReports, listBlocked, listReports, reportContent, resolveReports, unblockUser } from "@/lib/moderation";
import { makeCreator, makeUser, resetDb } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const sign = async (path) => `https://signed.example/${path}`;

// A school with one course, two students in it, and an outsider; a post, and a chat channel for everyone.
async function setup() {
  const { user: creatorUser, creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: `c-${Math.random().toString(36).slice(2, 8)}`, title: "A", status: "PUBLISHED" } });
  const [ann, bob, outsider] = [await makeUser(), await makeUser(), await makeUser()];
  await db.enrollment.createMany({ data: [ann, bob].map((u) => ({ userId: u.id, courseId: course.id })) });
  const post = await createPost({ creatorId: creator.id, body: "hello" });
  const fields = cleanChannelFields({ name: "Chat", visibility: "VISIBLE", messagesOn: true, studentsCanWrite: true }).value;
  const channelId = (await createChannel({ creatorId: creator.id, groupId: "", fields, audience: { all: true, courseIds: [], userIds: [] } })).id;
  return { creatorUser, creator, ann, bob, outsider, post, channelId };
}

describe("reporting", () => {
  it("a student reports a post, a comment and a message; the creator sees each once with every report", async () => {
    const { creatorUser, creator, ann, bob, post, channelId } = await setup();
    const comment = await addComment({ postId: post.id, userId: bob.id, body: "rude" });
    const message = (await sendMessage({ scope: "channel", id: channelId, userId: bob.id, body: "spam spam", sign })).message;

    expect((await reportContent({ userId: ann.id, kind: "POST", targetId: post.id, reason: "spam" })).ok).toBe(true);
    expect((await reportContent({ userId: ann.id, kind: "COMMENT", targetId: comment.id, reason: "harassment", details: "not nice" })).ok).toBe(true);
    expect((await reportContent({ userId: ann.id, kind: "MESSAGE", targetId: message.id, reason: "spam" })).ok).toBe(true);
    // Twice is fine, and still one report.
    expect((await reportContent({ userId: ann.id, kind: "MESSAGE", targetId: message.id, reason: "other" })).ok).toBe(true);
    expect(await db.report.count()).toBe(3);

    const items = await listReports({ creatorId: creator.id });
    expect(items).toHaveLength(3);
    const c = items.find((i) => i.kind === "COMMENT");
    expect(c.content.text).toBe("rude");
    expect(c.reports[0]).toMatchObject({ reason: "Harassment or bullying", details: "not nice" });
    expect(c.targetUserId).toBe(bob.id);
    expect(await countOpenReports(creator.id)).toBe(3);
    expect(creatorUser.id).toBeTruthy();
  });

  it("refuses your own content, an unknown reason, strangers and the creator", async () => {
    const { creatorUser, ann, bob, outsider, post } = await setup();
    const mine = await addComment({ postId: post.id, userId: ann.id, body: "me" });
    expect((await reportContent({ userId: ann.id, kind: "COMMENT", targetId: mine.id, reason: "spam" })).error).toBeTruthy();
    expect((await reportContent({ userId: ann.id, kind: "POST", targetId: post.id, reason: "nope" })).error).toBeTruthy();
    expect((await reportContent({ userId: ann.id, kind: "USER", targetId: bob.id, reason: "spam" })).error).toBeTruthy();
    expect((await reportContent({ userId: outsider.id, kind: "POST", targetId: post.id, reason: "spam" })).error).toBeTruthy();
    expect((await reportContent({ userId: creatorUser.id, kind: "POST", targetId: post.id, reason: "spam" })).error).toBeTruthy();
    expect(await db.report.count()).toBe(0);
  });

  it("the creator removes reported content, or dismisses the reports", async () => {
    const { creatorUser, creator, ann, bob, post, channelId } = await setup();
    const comment = await addComment({ postId: post.id, userId: bob.id, body: "rude" });
    const message = (await sendMessage({ scope: "channel", id: channelId, userId: bob.id, body: "bad", sign })).message;
    await reportContent({ userId: ann.id, kind: "COMMENT", targetId: comment.id, reason: "hate" });
    await reportContent({ userId: ann.id, kind: "MESSAGE", targetId: message.id, reason: "spam" });
    await reportContent({ userId: ann.id, kind: "POST", targetId: post.id, reason: "other" });

    expect((await resolveReports({ creatorId: creator.id, userId: creatorUser.id, kind: "COMMENT", targetId: comment.id, action: "remove" })).ok).toBe(true);
    expect(await db.postComment.findUnique({ where: { id: comment.id } })).toBeNull();
    const msg = await resolveReports({ creatorId: creator.id, userId: creatorUser.id, kind: "MESSAGE", targetId: message.id, action: "remove" });
    expect(msg.ok).toBe(true);
    expect((await db.chatMessage.findUnique({ where: { id: message.id } })).deletedAt).not.toBeNull();
    expect((await resolveReports({ creatorId: creator.id, userId: creatorUser.id, kind: "POST", targetId: post.id, action: "dismiss" })).ok).toBe(true);
    expect(await db.post.findUnique({ where: { id: post.id } })).not.toBeNull();

    expect(await listReports({ creatorId: creator.id })).toHaveLength(0);
    const done = await listReports({ creatorId: creator.id, status: "DONE" });
    expect(done.map((d) => d.status).sort()).toEqual(["DISMISSED", "REMOVED", "REMOVED"]);
  });

  it("one school cannot see or resolve another school's reports", async () => {
    const { creator, ann, post } = await setup();
    await reportContent({ userId: ann.id, kind: "POST", targetId: post.id, reason: "spam" });
    const { user: otherUser, creator: other } = await makeCreator();
    expect(await listReports({ creatorId: other.id })).toHaveLength(0);
    expect((await resolveReports({ creatorId: other.id, userId: otherUser.id, kind: "POST", targetId: post.id, action: "remove" })).error).toBeTruthy();
    expect(await db.post.findUnique({ where: { id: post.id } })).not.toBeNull();
    expect(await countOpenReports(creator.id)).toBe(1);
  });
});

describe("blocking", () => {
  it("hides the blocked student's comments and messages from the blocker only, until unblocked", async () => {
    const { ann, bob, post, channelId } = await setup();
    await addComment({ postId: post.id, userId: bob.id, body: "from bob" });
    await addComment({ postId: post.id, userId: ann.id, body: "from ann" });
    await sendMessage({ scope: "channel", id: channelId, userId: bob.id, body: "bob says", sign });

    expect((await blockUser({ userId: ann.id, targetId: bob.id })).ok).toBe(true);
    expect((await blockUser({ userId: ann.id, targetId: bob.id })).ok).toBe(true); // again is fine
    const seen = async (userId) => (await loadComments({ postId: post.id, userId })).comments.map((c) => c.body);
    const said = async (userId) => (await loadMessages({ scope: "channel", id: channelId, userId, sign })).messages.map((m) => m.body);
    expect(await seen(ann.id)).toEqual(["from ann"]);
    expect(await said(ann.id)).toEqual([]);
    // Bob still sees everything.
    expect(await seen(bob.id)).toEqual(["from bob", "from ann"]);
    expect(await said(bob.id)).toEqual(["bob says"]);

    expect((await listBlocked({ userId: ann.id })).map((p) => p.id)).toEqual([bob.id]);
    await unblockUser({ userId: ann.id, targetId: bob.id });
    expect(await seen(ann.id)).toEqual(["from bob", "from ann"]);
    expect(await listBlocked({ userId: ann.id })).toEqual([]);
  });

  it("cannot block yourself, someone unknown, or a school's creator", async () => {
    const { creatorUser, ann } = await setup();
    expect((await blockUser({ userId: ann.id, targetId: ann.id })).error).toBeTruthy();
    expect((await blockUser({ userId: ann.id, targetId: "00000000-0000-0000-0000-000000000000" })).error).toBeTruthy();
    expect((await blockUser({ userId: ann.id, targetId: "not-a-uuid" })).error).toBeTruthy();
    expect((await blockUser({ userId: ann.id, targetId: creatorUser.id })).error).toBeTruthy();
    expect(await db.userBlock.count()).toBe(0);
  });

  it("comments say who wrote them, so the viewer can report or block", async () => {
    const { ann, bob, post } = await setup();
    await addComment({ postId: post.id, userId: bob.id, body: "hi" });
    const [c] = (await loadComments({ postId: post.id, userId: ann.id })).comments;
    expect(c).toMatchObject({ authorId: bob.id, mine: false });
  });
});
