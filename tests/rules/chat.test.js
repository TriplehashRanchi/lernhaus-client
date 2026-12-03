import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createChannel, cleanChannelFields, deleteChannel } from "@/lib/channels";
import {
  BODY_MAX,
  attachmentFolder,
  checkChatFile,
  cleanBody,
  deleteMessage,
  editMessage,
  listChannelChats,
  listInboxForCreator,
  listInboxForStudent,
  loadChatSummary,
  loadMessages,
  markRead,
  openRoom,
  pinMessage,
  sendMessage,
  startConversation,
  unreadCounts,
} from "@/lib/chat";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

// Signing files needs the storage service, which tests never call.
const sign = async (path) => `https://signed.example/${path}`;

// A creator with a course, an enrolled student, a second student in another course, and a stranger.
async function setup() {
  const { user: creatorUser, creator } = await makeCreator();
  const course = (title) => db.course.create({ data: { creatorId: creator.id, slug: `c-${Math.random().toString(36).slice(2, 8)}`, title, status: "PUBLISHED" } });
  const [courseA, courseB] = [await course("A"), await course("B")];
  const studentA = await makeUser();
  const studentB = await makeUser();
  await db.enrollment.create({ data: { userId: studentA.id, courseId: courseA.id } });
  await db.enrollment.create({ data: { userId: studentB.id, courseId: courseB.id } });
  const stranger = await makeUser();
  return { creatorUser, creator, courseA, courseB, studentA, studentB, stranger };
}

async function chatChannel(creator, { courseIds = null, visibility = "VISIBLE", studentsCanWrite = true, messagesOn = true } = {}) {
  const fields = cleanChannelFields({ name: "Chat", visibility, messagesOn, studentsCanWrite }).value;
  const audience = courseIds ? { all: false, courseIds, userIds: [] } : { all: true, courseIds: [], userIds: [] };
  return (await createChannel({ creatorId: creator.id, groupId: "", fields, audience })).id;
}

const send = (scope, id, userId, body, extra = {}) => sendMessage({ scope, id, userId, body, sign, ...extra });
const bodies = async (scope, id, userId) => (await loadMessages({ scope, id, userId, sign })).messages.map((m) => m.body);

describe("checking what is typed", () => {
  it("messages are trimmed, tidied and limited", () => {
    expect(cleanBody("  hello  ").value).toBe("hello");
    expect(cleanBody("a\n\n\n\n\nb").value).toBe("a\n\nb");
    expect(cleanBody("x".repeat(BODY_MAX + 1)).error).toBeTruthy();
    expect(cleanBody("x".repeat(BODY_MAX)).value).toHaveLength(BODY_MAX);
  });

  it("files must be an allowed type and at most 25 MB", () => {
    expect(checkChatFile({ name: "notes.pdf", size: 1000 })).toBeNull();
    expect(checkChatFile({ name: "photo.JPG", size: 5 * 1024 * 1024 })).toBeNull();
    expect(checkChatFile({ name: "run.exe", size: 1000 })).toBeTruthy();
    expect(checkChatFile({ name: "page.html", size: 1000 })).toBeTruthy();
    expect(checkChatFile({ name: "big.zip", size: 26 * 1024 * 1024 })).toBeTruthy();
    // Short videos are allowed, up to 100 MB.
    expect(checkChatFile({ name: "clip.mp4", size: 60 * 1024 * 1024 })).toBeNull();
    expect(checkChatFile({ name: "clip.mov", size: 101 * 1024 * 1024 })).toBeTruthy();
    expect(checkChatFile({ name: "empty.pdf", size: 0 })).toBeTruthy();
  });
});

describe("a channel's chat", () => {
  it("only exists when the channel has it turned on", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const off = await chatChannel(creator, { messagesOn: false });
    expect(await openRoom({ scope: "channel", id: off, userId: creatorUser.id })).toBeNull();
    expect(await openRoom({ scope: "channel", id: off, userId: studentA.id })).toBeNull();
    const on = await chatChannel(creator);
    expect((await openRoom({ scope: "channel", id: on, userId: creatorUser.id })).role).toBe("creator");
  });

  it("is for the channel's members: they read and write, nobody else does", async () => {
    const { creatorUser, creator, courseA, studentA, studentB, stranger } = await setup();
    const id = await chatChannel(creator, { courseIds: [courseA.id] });
    expect((await send("channel", id, studentA.id, "hello everyone")).ok).toBe(true);
    expect((await send("channel", id, creatorUser.id, "welcome")).ok).toBe(true);
    expect(await bodies("channel", id, studentA.id)).toEqual(["hello everyone", "welcome"]);
    expect(await bodies("channel", id, creatorUser.id)).toEqual(["hello everyone", "welcome"]);

    for (const outsider of [studentB, stranger]) {
      expect(await loadMessages({ scope: "channel", id, userId: outsider.id, sign })).toBeNull();
      expect((await send("channel", id, outsider.id, "let me in")).error).toBeTruthy();
    }
  });

  it("a hidden channel's chat is the creator's alone", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const id = await chatChannel(creator, { visibility: "HIDDEN" });
    expect((await send("channel", id, creatorUser.id, "testing")).ok).toBe(true);
    expect(await loadMessages({ scope: "channel", id, userId: studentA.id, sign })).toBeNull();
    expect((await send("channel", id, studentA.id, "hi")).error).toBeTruthy();
  });

  it("the creator can make it read-only for students", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const id = await chatChannel(creator, { studentsCanWrite: false });
    expect((await send("channel", id, creatorUser.id, "announcement")).ok).toBe(true);
    expect(await bodies("channel", id, studentA.id)).toEqual(["announcement"]);
    expect((await send("channel", id, studentA.id, "reply")).error).toBeTruthy();
  });

  it("pages through the messages: the newest first, then earlier ones, then only the new ones", async () => {
    const { creatorUser, creator } = await setup();
    const id = await chatChannel(creator);
    const ids = [];
    for (let i = 1; i <= 7; i++) ids.push((await send("channel", id, creatorUser.id, `m${i}`)).message.id);
    const newest = await loadMessages({ scope: "channel", id, userId: creatorUser.id, take: 3, sign });
    expect(newest.messages.map((m) => m.body)).toEqual(["m5", "m6", "m7"]);
    expect(newest.hasMore).toBe(true);
    const older = await loadMessages({ scope: "channel", id, userId: creatorUser.id, take: 3, before: ids[4], sign });
    expect(older.messages.map((m) => m.body)).toEqual(["m2", "m3", "m4"]);
    const fresh = await loadMessages({ scope: "channel", id, userId: creatorUser.id, after: ids[5], sign });
    expect(fresh.messages.map((m) => m.body)).toEqual(["m7"]);
  });

  it("shows the creator under their creator name and picture", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const id = await chatChannel(creator);
    await send("channel", id, creatorUser.id, "hi");
    const [message] = (await loadMessages({ scope: "channel", id, userId: studentA.id, sign })).messages;
    expect(message.sender.isCreator).toBe(true);
    expect(message.sender.name).toBe(creator.displayName);
    expect(message.mine).toBe(false);
  });
});

describe("files and pictures", () => {
  it("are accepted only from the chat's own folder, with an allowed type", async () => {
    const { creatorUser, creator } = await setup();
    const id = await chatChannel(creator);
    const folder = attachmentFolder("channel", id);
    const good = { path: `${folder}/ab12cd34-notes.pdf`, name: "notes.pdf", size: 2000 };
    const sent = await send("channel", id, creatorUser.id, "", { attachment: good });
    expect(sent.ok).toBe(true);
    expect(sent.message.attachment).toMatchObject({ name: "notes.pdf", isImage: false, url: `https://signed.example/${good.path}` });

    const picture = await send("channel", id, creatorUser.id, "look", { attachment: { path: `${folder}/x-photo.png`, name: "photo.png", size: 3000 } });
    expect(picture.message.attachment.isImage).toBe(true);
    expect(picture.message.attachment.kind).toBe("image");
    const clip = await send("channel", id, creatorUser.id, "", { attachment: { path: `${folder}/y-clip.mp4`, name: "clip.mp4", size: 5000 } });
    expect(clip.message.attachment.kind).toBe("video");
    const song = await send("channel", id, creatorUser.id, "", { attachment: { path: `${folder}/z-song.mp3`, name: "song.mp3", size: 5000 } });
    expect(song.message.attachment.kind).toBe("audio");

    expect((await send("channel", id, creatorUser.id, "", { attachment: { path: "chat/channel/other/x-notes.pdf", name: "notes.pdf", size: 10 } })).error).toBeTruthy();
    expect((await send("channel", id, creatorUser.id, "", { attachment: { path: `${folder}/../x.pdf`, name: "x.pdf", size: 10 } })).error).toBeTruthy();
    expect((await send("channel", id, creatorUser.id, "", { attachment: { path: `${folder}/x.exe`, name: "x.exe", size: 10 } })).error).toBeTruthy();
    expect((await send("channel", id, creatorUser.id, "   ")).error).toBeTruthy();
  });

  it("go when the message is deleted, and when the channel is deleted", async () => {
    const { creatorUser, creator } = await setup();
    const id = await chatChannel(creator);
    const folder = attachmentFolder("channel", id);
    const a = await send("channel", id, creatorUser.id, "one", { attachment: { path: `${folder}/1-a.pdf`, name: "a.pdf", size: 10 } });
    await send("channel", id, creatorUser.id, "two", { attachment: { path: `${folder}/2-b.pdf`, name: "b.pdf", size: 10 } });
    const removed = await deleteMessage({ messageId: a.message.id, userId: creatorUser.id });
    expect(removed.removedPath).toBe(`${folder}/1-a.pdf`);
    const gone = await deleteChannel({ creatorId: creator.id, channelId: id });
    expect(gone.removedPrivatePaths).toEqual([`${folder}/2-b.pdf`]);
  });
});

describe("deleting messages", () => {
  it("people delete their own, the creator deletes any, nobody else deletes anything", async () => {
    const { creatorUser, creator, studentA, courseA } = await setup();
    const other = await makeUser();
    await db.enrollment.create({ data: { userId: other.id, courseId: courseA.id } });
    const id = await chatChannel(creator);
    const mine = (await send("channel", id, studentA.id, "mine")).message.id;
    const theirs = (await send("channel", id, other.id, "theirs")).message.id;
    expect((await deleteMessage({ messageId: theirs, userId: studentA.id })).error).toBeTruthy();
    expect((await deleteMessage({ messageId: mine, userId: studentA.id })).ok).toBe(true);
    expect((await deleteMessage({ messageId: theirs, userId: creatorUser.id })).ok).toBe(true);

    const after = (await loadMessages({ scope: "channel", id, userId: creatorUser.id, sign })).messages;
    expect(after).toHaveLength(2);
    expect(after.every((m) => m.deleted && m.body === "")).toBe(true);
  });
});

describe("editing and pinning", () => {
  it("only the sender edits a message, and an edit is marked", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const id = await chatChannel(creator);
    const sent = (await send("channel", id, studentA.id, "helo there")).message;
    expect((await editMessage({ messageId: sent.id, userId: creatorUser.id, body: "hacked", sign })).error).toBeTruthy(); // not even the creator
    const edited = await editMessage({ messageId: sent.id, userId: studentA.id, body: "  hello there  ", sign });
    expect(edited.ok).toBe(true);
    expect(edited.message).toMatchObject({ body: "hello there", edited: true });
    expect(edited.notify).toContain(`chat-channel-${id}`);
    expect((await bodies("channel", id, creatorUser.id))).toEqual(["hello there"]);
    // Changing nothing is not an edit; empty and too long are refused.
    const same = await editMessage({ messageId: sent.id, userId: studentA.id, body: "hello there", sign });
    expect(same.notify).toEqual([]);
    expect((await editMessage({ messageId: sent.id, userId: studentA.id, body: "   ", sign })).error).toBeTruthy();
    expect((await editMessage({ messageId: sent.id, userId: studentA.id, body: "x".repeat(BODY_MAX + 1), sign })).error).toBeTruthy();
    // A deleted message cannot be edited, and someone who lost access cannot edit.
    const other = (await send("channel", id, studentA.id, "second")).message;
    await deleteMessage({ messageId: other.id, userId: studentA.id });
    expect((await editMessage({ messageId: other.id, userId: studentA.id, body: "back", sign })).error).toBeTruthy();
    await db.channel.update({ where: { id }, data: { audienceAll: false } });
    expect((await editMessage({ messageId: sent.id, userId: studentA.id, body: "late", sign })).error).toBeTruthy();
  });

  it("a file keeps its message even when the text is cleared", async () => {
    const { creatorUser, creator } = await setup();
    const id = await chatChannel(creator);
    const sent = await send("channel", id, creatorUser.id, "see attached", { attachment: { path: `${attachmentFolder("channel", id)}/1-a.pdf`, name: "a.pdf", size: 10 } });
    const cleared = await editMessage({ messageId: sent.message.id, userId: creatorUser.id, body: "", sign });
    expect(cleared.ok).toBe(true);
    expect(cleared.message.attachment.name).toBe("a.pdf");
  });

  it("only the creator pins, pins show newest first at the top, and a deleted message is unpinned", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const id = await chatChannel(creator);
    const a = (await send("channel", id, creatorUser.id, "Rules of the group")).message;
    const b = (await send("channel", id, studentA.id, "A student question")).message;
    expect((await pinMessage({ messageId: a.id, userId: studentA.id, pinned: true })).error).toBeTruthy();
    expect((await pinMessage({ messageId: a.id, userId: creatorUser.id, pinned: true })).ok).toBe(true);
    expect((await pinMessage({ messageId: b.id, userId: creatorUser.id, pinned: true })).ok).toBe(true);
    const seen = await loadMessages({ scope: "channel", id, userId: studentA.id, sign });
    expect(seen.pins.map((p) => p.text)).toEqual(["A student question", "Rules of the group"]);
    expect(seen.messages.find((m) => m.id === a.id).pinned).toBe(true);

    await pinMessage({ messageId: b.id, userId: creatorUser.id, pinned: false });
    await deleteMessage({ messageId: a.id, userId: creatorUser.id });
    expect((await loadMessages({ scope: "channel", id, userId: studentA.id, sign })).pins).toEqual([]);
    expect((await pinMessage({ messageId: a.id, userId: creatorUser.id, pinned: true })).error).toBeTruthy();
  });

  it("works in a direct conversation too, with only the creator pinning", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const { id } = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: studentA.id });
    const m = (await send("dm", id, studentA.id, "my address is ...")).message;
    expect((await pinMessage({ messageId: m.id, userId: studentA.id, pinned: true })).error).toBeTruthy();
    expect((await pinMessage({ messageId: m.id, userId: creatorUser.id, pinned: true })).ok).toBe(true);
    expect((await loadMessages({ scope: "dm", id, userId: studentA.id, sign })).pins).toHaveLength(1);
  });
});

describe("direct conversations", () => {
  it("either side can start one, but only between a creator and their own student", async () => {
    const { creatorUser, creator, studentA, stranger } = await setup();
    const fromStudent = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: studentA.id });
    const fromCreator = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: creatorUser.id });
    expect(fromStudent.ok).toBe(true);
    expect(fromCreator.id).toBe(fromStudent.id); // the same conversation
    expect((await startConversation({ creatorId: creator.id, studentId: stranger.id, byUserId: stranger.id })).error).toBeTruthy();
    expect((await startConversation({ creatorId: creator.id, studentId: stranger.id, byUserId: creatorUser.id })).error).toBeTruthy();
    expect((await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: stranger.id })).error).toBeTruthy();
  });

  it("are private to the two of them, and end for the student when they lose access", async () => {
    const { creatorUser, creator, courseA, studentA, studentB } = await setup();
    const { id } = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: studentA.id });
    await send("dm", id, studentA.id, "Hi, a question about week 2");
    await send("dm", id, creatorUser.id, "Sure, ask away");
    expect(await bodies("dm", id, studentA.id)).toEqual(["Hi, a question about week 2", "Sure, ask away"]);
    expect(await bodies("dm", id, creatorUser.id)).toHaveLength(2);
    // Another student, and another creator, see nothing.
    expect(await loadMessages({ scope: "dm", id, userId: studentB.id, sign })).toBeNull();
    const { user: otherCreatorUser } = await makeCreator();
    expect(await loadMessages({ scope: "dm", id, userId: otherCreatorUser.id, sign })).toBeNull();
    expect((await send("dm", id, studentB.id, "hello")).error).toBeTruthy();

    await db.enrollment.deleteMany({ where: { userId: studentA.id, courseId: courseA.id } });
    expect(await loadMessages({ scope: "dm", id, userId: studentA.id, sign })).toBeNull();
  });

  it("tells both sides which topics to signal, and nobody else", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const { id } = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: studentA.id });
    const sent = await send("dm", id, studentA.id, "hi");
    expect(sent.notify.sort()).toEqual([`chat-dm-${id}`, `chat-user-${creatorUser.id}`, `chat-user-${studentA.id}`].sort());
  });
});

describe("channel chats in the inbox", () => {
  it("list the chat channels a person can open, with the last message and unread count", async () => {
    const { creatorUser, creator, courseA, studentA, studentB } = await setup();
    const open = await chatChannel(creator);
    const mine = await chatChannel(creator, { courseIds: [courseA.id] });
    const hidden = await chatChannel(creator, { visibility: "HIDDEN" });
    await chatChannel(creator, { messagesOn: false });
    await send("channel", mine, creatorUser.id, "Welcome to the group");
    await send("channel", mine, studentA.id, "Thanks");

    const forCreator = await listChannelChats({ userId: creatorUser.id, creatorId: creator.id });
    expect(forCreator.map((c) => c.id).sort()).toEqual([open, mine, hidden].sort()); // hidden ones too; no chat-less channel
    expect(forCreator[0]).toMatchObject({ id: mine, kind: "channel", last: { text: expect.stringContaining("Thanks") }, unread: 1 });

    const forA = await listChannelChats({ userId: studentA.id });
    expect(forA.map((c) => c.id).sort()).toEqual([open, mine].sort()); // not the hidden one
    expect(forA.find((c) => c.id === mine)).toMatchObject({ unread: 1, last: { text: "You: Thanks" } });
    const forB = await listChannelChats({ userId: studentB.id });
    expect(forB.map((c) => c.id)).toEqual([open]); // not in the course channel
  });
});

describe("unread counts and the inboxes", () => {
  it("count what others wrote since the last read, never the person's own or deleted messages", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const { id } = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: studentA.id });
    await send("dm", id, creatorUser.id, "one");
    const two = await send("dm", id, creatorUser.id, "two");
    await send("dm", id, studentA.id, "my own reply");
    expect((await unreadCounts({ userId: studentA.id, conversationIds: [id] })).conversations[id]).toBe(2);
    expect((await unreadCounts({ userId: creatorUser.id, conversationIds: [id] })).conversations[id]).toBe(1);

    await deleteMessage({ messageId: two.message.id, userId: creatorUser.id });
    expect((await unreadCounts({ userId: studentA.id, conversationIds: [id] })).conversations[id]).toBe(1);

    expect((await markRead({ scope: "dm", id, userId: studentA.id })).ok).toBe(true);
    expect((await unreadCounts({ userId: studentA.id, conversationIds: [id] })).conversations[id]).toBeUndefined();
    await send("dm", id, creatorUser.id, "three");
    expect((await unreadCounts({ userId: studentA.id, conversationIds: [id] })).conversations[id]).toBe(1);
    expect((await markRead({ scope: "dm", id, userId: (await makeUser()).id })).error).toBeTruthy();
  });

  it("add up for the menu: each chat channel and all direct messages", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const channel = await chatChannel(creator);
    const { id } = await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: creatorUser.id });
    await send("channel", channel, creatorUser.id, "a");
    await send("channel", channel, creatorUser.id, "b");
    await send("dm", id, creatorUser.id, "c");
    const summary = await loadChatSummary({ userId: studentA.id, channelIds: [channel] });
    expect(summary).toEqual({ channels: { [channel]: 2 }, dm: 1 });
  });

  it("list every conversation for the creator, and every creator for the student", async () => {
    const { creatorUser, creator, studentA, studentB } = await setup();
    const a = (await startConversation({ creatorId: creator.id, studentId: studentA.id, byUserId: studentA.id })).id;
    await send("dm", a, studentA.id, "first question");
    const b = (await startConversation({ creatorId: creator.id, studentId: studentB.id, byUserId: creatorUser.id })).id;
    await send("dm", b, creatorUser.id, "Hello B");

    const inbox = await listInboxForCreator({ creatorId: creator.id, userId: creatorUser.id });
    expect(inbox.map((c) => c.id)).toEqual([b, a]); // most recent first
    expect(inbox.find((c) => c.id === a)).toMatchObject({ unread: 1, last: { text: "first question", mine: false } });
    expect(inbox.find((c) => c.id === b)).toMatchObject({ unread: 0, last: { text: "Hello B", mine: true } });

    const mine = await listInboxForStudent({ userId: studentA.id });
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id: a, unread: 0, person: { name: creator.displayName }, last: { text: "first question", mine: true } });
    // A student who has never written still sees the creator, with no conversation yet.
    await db.conversation.deleteMany({ where: { studentId: studentB.id } });
    expect((await listInboxForStudent({ userId: studentB.id }))[0]).toMatchObject({ id: null, unread: 0 });
  });
});
