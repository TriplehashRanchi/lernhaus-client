import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  EMOJIS,
  cleanChannelFields,
  cleanLink,
  cleanName,
  createChannel,
  countChannelMembers,
  createGroup,
  createLink,
  deleteChannel,
  deleteGroup,
  listChannelMembers,
  loadChannel,
  loadMenuForCreator,
  loadMenusForStudent,
  reorderChannels,
  reorderGroups,
  resolveChannelAudience,
  setChannelVisibility,
  updateChannel,
} from "@/lib/channels";
import { addComment, createPost, createRepost, loadChannelFeed, loadFeed, loadPost, toggleLike } from "@/lib/community";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const all = { all: true, courseIds: [], userIds: [] };
const fields = (name = "Wins", visibility = "VISIBLE") => cleanChannelFields({ name, emoji: "🏆", visibility }).value;

// A creator with two courses, a student in each, and a stranger who bought nothing.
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

async function channelFor(creator, audience, visibility = "VISIBLE", name = "Wins") {
  const res = await createChannel({ creatorId: creator.id, groupId: "", fields: fields(name, visibility), audience });
  return res.id;
}

describe("checking what is typed", () => {
  it("names", () => {
    expect(cleanName("  Intro  ").value).toBe("Intro");
    expect(cleanName("   ").error).toBeTruthy();
    expect(cleanName("x".repeat(21)).error).toBeTruthy();
    expect(cleanChannelFields({ name: "Wins", emoji: "🏆", visibility: "VISIBLE" }).value).toEqual({ name: "Wins", emoji: "🏆", visibility: "VISIBLE", feedOn: true, messagesOn: false, studentsCanWrite: true });
    expect(cleanChannelFields({ name: "A", feedOn: false, messagesOn: false }).error).toBeTruthy();
    expect(cleanChannelFields({ name: "A", feedOn: false, messagesOn: true }).value.messagesOn).toBe(true);
  });

  it("only known pictures are kept, and anything but VISIBLE means hidden", () => {
    expect(EMOJIS).toContain("🏆");
    expect(cleanChannelFields({ name: "A", emoji: "<script>", visibility: "everyone" }).value).toMatchObject({ name: "A", emoji: "", visibility: "HIDDEN" });
  });

  it("links are made https and refuse rubbish", () => {
    expect(cleanLink({ title: "Site", url: "example.com/x" }).value).toEqual({ title: "Site", url: "https://example.com/x" });
    expect(cleanLink({ title: "", url: "example.com" }).error).toBeTruthy();
    expect(cleanLink({ title: "Bad", url: "javascript:alert(1)" }).error).toBeTruthy();
    expect(cleanLink({ title: "Bad", url: "nodots" }).error).toBeTruthy();
  });
});

describe("who belongs to a channel", () => {
  it("every student, or the chosen courses and students, never anyone else's", async () => {
    const { creator, courseA, studentA, studentB, stranger } = await setup();
    const other = await makeCreator();
    const foreignCourse = await db.course.create({ data: { creatorId: other.creator.id, slug: "f-1", title: "Foreign", status: "PUBLISHED" } });

    expect(await resolveChannelAudience(creator.id, undefined)).toEqual(all);
    expect((await resolveChannelAudience(creator.id, { all: false, courseIds: [], userIds: [] })).error).toBeTruthy();
    // Another creator's course and someone who bought nothing are dropped, which leaves nothing chosen.
    expect((await resolveChannelAudience(creator.id, { all: false, courseIds: [foreignCourse.id], userIds: [stranger.id] })).error).toBeTruthy();
    const ok = await resolveChannelAudience(creator.id, { all: false, courseIds: [courseA.id, foreignCourse.id], userIds: [studentB.id, stranger.id] });
    expect(ok).toEqual({ all: false, courseIds: [courseA.id], userIds: [studentB.id] });
    expect(studentA.id).toBeTruthy();
  });

  it("a hidden channel is the creator's alone", async () => {
    const { creatorUser, creator, studentA } = await setup();
    const id = await channelFor(creator, all, "HIDDEN");
    expect((await loadChannel({ channelId: id, userId: creatorUser.id })).role).toBe("creator");
    expect(await loadChannel({ channelId: id, userId: studentA.id })).toBeNull();
    await setChannelVisibility({ creatorId: creator.id, channelId: id, visibility: "VISIBLE" });
    const asStudent = await loadChannel({ channelId: id, userId: studentA.id });
    expect(asStudent.role).toBe("student");
    // A student is never sent who else is in the channel.
    expect(asStudent.channel.audience).toBeNull();
    expect((await loadChannel({ channelId: id, userId: creatorUser.id })).channel.audience.all).toBe(true);
  });

  it("a channel for chosen courses and students lets in exactly those", async () => {
    const { creator, courseA, studentA, studentB, stranger } = await setup();
    const third = await makeUser();
    await db.enrollment.create({ data: { userId: third.id, courseId: courseA.id } });
    const extra = await makeUser();
    await db.enrollment.create({ data: { userId: extra.id, courseId: (await db.course.findFirst({ where: { creatorId: creator.id, NOT: { id: courseA.id } } })).id } });

    const byCourse = await channelFor(creator, { all: false, courseIds: [courseA.id], userIds: [] }, "VISIBLE", "By course");
    const byPerson = await channelFor(creator, { all: false, courseIds: [], userIds: [extra.id] }, "VISIBLE", "By person");
    const can = async (channelId, user) => Boolean(await loadChannel({ channelId, userId: user.id }));

    expect(await can(byCourse, studentA)).toBe(true);
    expect(await can(byCourse, third)).toBe(true);
    expect(await can(byCourse, studentB)).toBe(false);
    expect(await can(byCourse, stranger)).toBe(false);
    expect(await can(byPerson, extra)).toBe(true);
    expect(await can(byPerson, studentA)).toBe(false);
  });

  it("losing the course takes the channel away, and a deleted course never opens a channel to everybody", async () => {
    const { creator, courseA, studentA } = await setup();
    const id = await channelFor(creator, { all: false, courseIds: [courseA.id], userIds: [] });
    expect(await loadChannel({ channelId: id, userId: studentA.id })).toBeTruthy();
    await db.course.delete({ where: { id: courseA.id } });
    // Nothing chosen any more, but it is still not "every student".
    expect(await loadChannel({ channelId: id, userId: studentA.id })).toBeNull();
    expect((await db.channel.findUnique({ where: { id } })).audienceAll).toBe(false);
  });
});

describe("a channel's picture", () => {
  it("is kept, replaced or removed, and its files are handed back for deletion", async () => {
    const { creator } = await setup();
    const created = await createChannel({ creatorId: creator.id, groupId: "", fields: fields(), audience: all, imageUrl: "https://files.example.test/one.jpg" });
    const get = async () => (await db.channel.findUnique({ where: { id: created.id } })).imageUrl;
    expect(await get()).toBe("https://files.example.test/one.jpg");

    // Saving without a new picture keeps it, and has nothing to delete.
    const kept = await updateChannel({ creatorId: creator.id, channelId: created.id, groupId: "", fields: fields("Renamed"), audience: all });
    expect(kept.replacedUrl).toBeNull();
    expect(await get()).toBe("https://files.example.test/one.jpg");

    // A new picture replaces it, and the old file is handed back.
    const swapped = await updateChannel({ creatorId: creator.id, channelId: created.id, groupId: "", fields: fields(), audience: all, imageUrl: "https://files.example.test/two.jpg" });
    expect(swapped.replacedUrl).toBe("https://files.example.test/one.jpg");

    // Removing it (null) hands that file back too.
    const removed = await updateChannel({ creatorId: creator.id, channelId: created.id, groupId: "", fields: fields(), audience: all, imageUrl: null });
    expect(removed.replacedUrl).toBe("https://files.example.test/two.jpg");
    expect(await get()).toBeNull();
  });

  it("is deleted with the channel", async () => {
    const { creator } = await setup();
    const created = await createChannel({ creatorId: creator.id, groupId: "", fields: fields(), audience: all, imageUrl: "https://files.example.test/pic.jpg" });
    const res = await deleteChannel({ creatorId: creator.id, channelId: created.id });
    expect(res.removedUrls).toContain("https://files.example.test/pic.jpg");
  });
});

describe("posts in channels", () => {
  it("are read, liked and commented on only by the channel's members, and stay off the main feed", async () => {
    const { creator, courseA, studentA, studentB } = await setup();
    const id = await channelFor(creator, { all: false, courseIds: [courseA.id], userIds: [] });
    const inside = await createPost({ creatorId: creator.id, body: "inside", channelId: id });
    await createPost({ creatorId: creator.id, body: "main feed" });

    // The channel's own feed.
    expect((await loadChannelFeed({ channelId: id, userId: studentA.id })).posts.map((p) => p.body)).toEqual(["inside"]);
    expect(await loadChannelFeed({ channelId: id, userId: studentB.id })).toBeNull();

    // The main feed never shows channel posts.
    const main = await loadFeed({ creatorId: creator.id, viewerId: studentA.id, mode: "student" });
    expect(main.posts.map((p) => p.body)).toEqual(["main feed"]);

    // Opening one, liking, commenting.
    expect(await loadPost({ postId: inside.id, userId: studentA.id })).toBeTruthy();
    expect(await loadPost({ postId: inside.id, userId: studentB.id })).toBeNull();
    expect((await toggleLike({ postId: inside.id, userId: studentA.id })).ok).toBe(true);
    expect((await toggleLike({ postId: inside.id, userId: studentB.id })).error).toBeTruthy();
    expect((await addComment({ postId: inside.id, userId: studentA.id, body: "hi" })).ok).toBe(true);
    expect((await addComment({ postId: inside.id, userId: studentB.id, body: "hi" })).error).toBeTruthy();
  });

  it("the creator sees a channel's posts, and the main feed shows no channel posts to the creator either", async () => {
    const { creatorUser, creator } = await setup();
    const id = await channelFor(creator, all, "HIDDEN");
    await createPost({ creatorId: creator.id, body: "in channel", channelId: id });
    await createPost({ creatorId: creator.id, body: "on feed" });
    expect((await loadChannelFeed({ channelId: id, userId: creatorUser.id })).posts.map((p) => p.body)).toEqual(["in channel"]);
    expect((await loadFeed({ creatorId: creator.id, viewerId: creatorUser.id, mode: "creator" })).posts.map((p) => p.body)).toEqual(["on feed"]);
  });

  it("a repost stays in the channel of the post inside it", async () => {
    const { creator } = await setup();
    const id = await channelFor(creator, all);
    const post = await createPost({ creatorId: creator.id, body: "original", channelId: id });
    const res = await createRepost({ creatorId: creator.id, postId: post.id, body: "again" });
    expect(res.post.channelId).toBe(id);
  });

  it("deleting a channel deletes its posts and tells which pictures to remove", async () => {
    const { creator } = await setup();
    const id = await channelFor(creator, all);
    await createPost({ creatorId: creator.id, body: "gone", channelId: id, imageUrls: ["https://files.example.test/a.jpg"] });
    await createPost({ creatorId: creator.id, body: "stays" });
    const res = await deleteChannel({ creatorId: creator.id, channelId: id });
    expect(res.removedUrls).toEqual(["https://files.example.test/a.jpg"]);
    expect((await db.post.findMany()).map((p) => p.body)).toEqual(["stays"]);
  });
});

describe("the menu", () => {
  it("a student only sees the channels they are in, and groups that still hold one", async () => {
    const { creator, courseA, studentA, studentB } = await setup();
    const group = (await createGroup({ creatorId: creator.id, name: "Silver" })).id;
    const empty = (await createGroup({ creatorId: creator.id, name: "Gold" })).id;
    const mine = (await createChannel({ creatorId: creator.id, groupId: group, fields: fields("Mine"), audience: { all: false, courseIds: [courseA.id], userIds: [] } })).id;
    await createChannel({ creatorId: creator.id, groupId: empty, fields: fields("Not mine"), audience: { all: false, courseIds: [(await db.course.findFirst({ where: { title: "B" } })).id], userIds: [] } });
    await createChannel({ creatorId: creator.id, groupId: group, fields: fields("Hidden", "HIDDEN"), audience: all });
    await createLink({ creatorId: creator.id, title: "Site", url: "https://example.com/" });

    const [menu] = await loadMenusForStudent(studentA.id);
    expect(menu.groups.map((g) => [g.name, g.channels.map((c) => c.id)])).toEqual([["Silver", [mine]]]);
    expect(menu.links.map((l) => l.title)).toEqual(["Site"]);

    const [other] = await loadMenusForStudent(studentB.id);
    expect(other.groups.map((g) => g.name)).toEqual(["Gold"]);

    // The creator sees everything, hidden ones too.
    const full = await loadMenuForCreator(creator.id);
    expect(full.groups.map((g) => [g.name, g.channels.length])).toEqual([["Silver", 2], ["Gold", 1]]);
  });

  it("deleting a group keeps its channels, which then have no group", async () => {
    const { creator } = await setup();
    const group = (await createGroup({ creatorId: creator.id, name: "Silver" })).id;
    const id = (await createChannel({ creatorId: creator.id, groupId: group, fields: fields(), audience: all })).id;
    await deleteGroup({ creatorId: creator.id, groupId: group });
    expect((await db.channel.findUnique({ where: { id } })).groupId).toBeNull();
    expect((await loadMenuForCreator(creator.id)).ungrouped.map((c) => c.id)).toEqual([id]);
  });

  it("a creator cannot touch another creator's groups, channels or links", async () => {
    const { creator } = await setup();
    const { creator: other } = await makeCreator();
    const group = (await createGroup({ creatorId: creator.id, name: "Mine" })).id;
    const id = (await createChannel({ creatorId: creator.id, groupId: group, fields: fields(), audience: all })).id;
    expect((await deleteGroup({ creatorId: other.id, groupId: group })).error).toBeTruthy();
    expect((await deleteChannel({ creatorId: other.id, channelId: id })).error).toBeTruthy();
    expect((await setChannelVisibility({ creatorId: other.id, channelId: id, visibility: "HIDDEN" })).error).toBeTruthy();
    expect((await updateChannel({ creatorId: other.id, channelId: id, groupId: "", fields: fields("Hacked"), audience: all })).error).toBeTruthy();
    // Putting a channel into someone else's group leaves it without a group.
    const made = await createChannel({ creatorId: other.id, groupId: group, fields: fields("Sneaky"), audience: all });
    expect((await db.channel.findUnique({ where: { id: made.id } })).groupId).toBeNull();
    expect((await db.channel.findUnique({ where: { id } })).name).toBe("Wins");
  });

  it("saves the order only when it names exactly what the creator has", async () => {
    const { creator } = await setup();
    const a = (await createGroup({ creatorId: creator.id, name: "A" })).id;
    const b = (await createGroup({ creatorId: creator.id, name: "B" })).id;
    expect((await reorderGroups({ creatorId: creator.id, ids: [b, a] })).ok).toBe(true);
    expect((await loadMenuForCreator(creator.id)).groups.map((g) => g.name)).toEqual(["B", "A"]);
    expect((await reorderGroups({ creatorId: creator.id, ids: [a] })).error).toBeTruthy();
    expect((await reorderGroups({ creatorId: creator.id, ids: [a, a] })).error).toBeTruthy();

    const c1 = (await createChannel({ creatorId: creator.id, groupId: a, fields: fields("One"), audience: all })).id;
    const c2 = (await createChannel({ creatorId: creator.id, groupId: a, fields: fields("Two"), audience: all })).id;
    expect((await reorderChannels({ creatorId: creator.id, groupId: a, ids: [c2, c1] })).ok).toBe(true);
    expect((await loadMenuForCreator(creator.id)).groups.find((g) => g.id === a).channels.map((c) => c.name)).toEqual(["Two", "One"]);
    expect((await reorderChannels({ creatorId: creator.id, groupId: b, ids: [c1, c2] })).error).toBeTruthy();
  });

  it("moving a channel to another group puts it last there", async () => {
    const { creator } = await setup();
    const a = (await createGroup({ creatorId: creator.id, name: "A" })).id;
    const b = (await createGroup({ creatorId: creator.id, name: "B" })).id;
    const first = (await createChannel({ creatorId: creator.id, groupId: b, fields: fields("First"), audience: all })).id;
    const moving = (await createChannel({ creatorId: creator.id, groupId: a, fields: fields("Moving"), audience: all })).id;
    await updateChannel({ creatorId: creator.id, channelId: moving, groupId: b, fields: fields("Moving"), audience: all });
    expect((await loadMenuForCreator(creator.id)).groups.find((g) => g.id === b).channels.map((c) => c.id)).toEqual([first, moving]);
  });
});

describe("a channel's members", () => {
  it("are listed for the creator only, matching who the channel is for, with a search", async () => {
    const { creatorUser, creator, courseA, studentA, studentB, stranger } = await setup();
    await db.user.update({ where: { id: studentA.id }, data: { name: "Asha Verma" } });
    await db.user.update({ where: { id: studentB.id }, data: { name: "Ravi Kumar" } });
    const third = await makeUser();
    await db.user.update({ where: { id: third.id }, data: { name: "Meera Iyer" } });
    await db.enrollment.create({ data: { userId: third.id, courseId: courseA.id } });

    const everyone = await createChannel({ creatorId: creator.id, groupId: "", fields: fields("All"), audience: all });
    const course = await createChannel({ creatorId: creator.id, groupId: "", fields: fields("A only"), audience: { all: false, courseIds: [courseA.id], userIds: [] } });

    expect((await listChannelMembers({ channelId: everyone.id, userId: creatorUser.id })).members.map((m) => m.name)).toEqual(["Asha Verma", "Meera Iyer", "Ravi Kumar"]);
    expect((await listChannelMembers({ channelId: course.id, userId: creatorUser.id })).members.map((m) => m.name)).toEqual(["Asha Verma", "Meera Iyer"]);
    expect((await listChannelMembers({ channelId: course.id, userId: creatorUser.id, query: "mee" })).members.map((m) => m.name)).toEqual(["Meera Iyer"]);
    // Nobody else gets the list, and no email leaves.
    expect(await listChannelMembers({ channelId: everyone.id, userId: studentA.id })).toBeNull();
    expect(await listChannelMembers({ channelId: everyone.id, userId: stranger.id })).toBeNull();
    expect(JSON.stringify(await listChannelMembers({ channelId: everyone.id, userId: creatorUser.id }))).not.toContain("@");
    // Paging.
    const page = await listChannelMembers({ channelId: everyone.id, userId: creatorUser.id, take: 2 });
    expect(page).toMatchObject({ hasMore: true, total: 3 });
    expect((await listChannelMembers({ channelId: everyone.id, userId: creatorUser.id, take: 2, skip: 2 })).members.map((m) => m.name)).toEqual(["Ravi Kumar"]);
  });

  it("are counted for anyone who can open the channel, the creator included", async () => {
    const { creatorUser, creator, courseA, studentA, studentB, stranger } = await setup();
    const id = (await createChannel({ creatorId: creator.id, groupId: "", fields: fields("A only"), audience: { all: false, courseIds: [courseA.id], userIds: [] } })).id;
    expect(await countChannelMembers({ channelId: id, userId: creatorUser.id })).toBe(2); // creator + one student
    expect(await countChannelMembers({ channelId: id, userId: studentA.id })).toBe(2);
    expect(await countChannelMembers({ channelId: id, userId: studentB.id })).toBeNull(); // not in it
    expect(await countChannelMembers({ channelId: id, userId: stranger.id })).toBeNull();
  });
});
