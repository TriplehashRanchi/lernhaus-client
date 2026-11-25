import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  addComment,
  createPost,
  createRepost,
  deleteComment,
  deletePost,
  isStudentOf,
  loadComments,
  loadFeed,
  loadPost,
  postTextSchema,
  recordView,
  repostCaptionSchema,
  setCommentsOff,
  setPinned,
  timeAgo,
  toggleLike,
  updatePost,
} from "@/lib/community";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

const hours = (n) => new Date(Date.now() + n * 60 * 60 * 1000);

// A creator with one course, one enrolled student, and one stranger who bought nothing.
async function setup() {
  const { user: creatorUser, creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "c-" + Math.random().toString(36).slice(2, 8), title: "Course", status: "PUBLISHED" } });
  const student = await makeUser();
  await db.enrollment.create({ data: { userId: student.id, courseId: course.id } });
  const stranger = await makeUser();
  return { creatorUser, creator, course, student, stranger };
}

describe("who can see the feed", () => {
  it("is only the creator's own students", async () => {
    const { creator, student, stranger } = await setup();
    expect(await isStudentOf(student.id, creator.id)).toBe(true);
    expect(await isStudentOf(stranger.id, creator.id)).toBe(false);
  });

  it("stops when the student's access is taken away", async () => {
    const { creator, student } = await setup();
    await db.enrollment.deleteMany({ where: { userId: student.id } });
    expect(await isStudentOf(student.id, creator.id)).toBe(false);
  });
});

describe("the feed", () => {
  it("hides scheduled posts from students but shows them to the creator", async () => {
    const { creatorUser, creator, student } = await setup();
    await createPost({ creatorId: creator.id, body: "live now" });
    await createPost({ creatorId: creator.id, body: "next week", publishAt: hours(24 * 7) });

    const seen = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" });
    expect(seen.posts.map((p) => p.body)).toEqual(["live now"]);

    const all = await loadFeed({ creatorId: creator.id, viewerId: creatorUser.id, mode: "creator", filter: "all" });
    expect(all.posts).toHaveLength(2);
    const scheduled = await loadFeed({ creatorId: creator.id, viewerId: creatorUser.id, mode: "creator", filter: "scheduled" });
    expect(scheduled.posts.map((p) => p.body)).toEqual(["next week"]);
  });

  it("shows a scheduled post once its time has passed, with no extra step", async () => {
    const { creator, student } = await setup();
    await createPost({ creatorId: creator.id, body: "soon", publishAt: hours(1) });

    expect((await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" })).posts).toHaveLength(0);
    const later = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student", now: hours(2) });
    expect(later.posts).toHaveLength(1);
  });

  it("puts pinned posts first, then the newest", async () => {
    const { creator, student } = await setup();
    const old = await createPost({ creatorId: creator.id, body: "old", publishAt: hours(-48) });
    await createPost({ creatorId: creator.id, body: "new", publishAt: hours(-1) });
    await setPinned({ postId: old.id, creatorId: creator.id, pinned: true });

    const feed = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" });
    expect(feed.posts.map((p) => p.body)).toEqual(["old", "new"]);
  });

  it("pages through posts", async () => {
    const { creator, student } = await setup();
    for (let i = 0; i < 5; i++) await createPost({ creatorId: creator.id, body: `p${i}`, publishAt: hours(-i - 1) });
    const first = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student", take: 3 });
    expect(first.posts).toHaveLength(3);
    expect(first.hasMore).toBe(true);
    const second = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student", take: 3, skip: 3 });
    expect(second.posts).toHaveLength(2);
    expect(second.hasMore).toBe(false);
  });

  it("does not let a stranger open a post, or a student open a scheduled one", async () => {
    const { creator, student, stranger } = await setup();
    const live = await createPost({ creatorId: creator.id, body: "live" });
    const later = await createPost({ creatorId: creator.id, body: "later", publishAt: hours(5) });

    expect(await loadPost({ postId: live.id, userId: stranger.id })).toBeNull();
    expect((await loadPost({ postId: live.id, userId: student.id })).role).toBe("student");
    expect(await loadPost({ postId: later.id, userId: student.id })).toBeNull();
  });
});

describe("likes", () => {
  it("count once per student and toggle off", async () => {
    const { creator, student } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });

    expect(await toggleLike({ postId: post.id, userId: student.id })).toMatchObject({ liked: true, likes: 1 });
    expect(await toggleLike({ postId: post.id, userId: student.id })).toMatchObject({ liked: false, likes: 0 });
  });

  it("survive two clicks arriving at the same moment", async () => {
    const { creator, student } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });
    await Promise.all([toggleLike({ postId: post.id, userId: student.id }), toggleLike({ postId: post.id, userId: student.id })]);
    expect(await db.postLike.count()).toBeLessThanOrEqual(1);
  });

  it("are refused for strangers and for scheduled posts", async () => {
    const { creator, student, stranger } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });
    const later = await createPost({ creatorId: creator.id, body: "later", publishAt: hours(3) });

    expect(await toggleLike({ postId: post.id, userId: stranger.id })).toHaveProperty("error");
    expect(await toggleLike({ postId: later.id, userId: student.id })).toHaveProperty("error");
    expect(await db.postLike.count()).toBe(0);
  });
});

describe("comments", () => {
  it("can be added by students and by the creator, and are refused for strangers", async () => {
    const { creatorUser, creator, student, stranger } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });

    expect(await addComment({ postId: post.id, userId: student.id, body: "nice" })).toMatchObject({ ok: true, comments: 1 });
    expect(await addComment({ postId: post.id, userId: creatorUser.id, body: "thanks" })).toMatchObject({ ok: true, comments: 2 });
    expect(await addComment({ postId: post.id, userId: stranger.id, body: "hello" })).toHaveProperty("error");
  });

  it("are refused when the creator turned comments off", async () => {
    const { creator, student } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });
    await setCommentsOff({ postId: post.id, creatorId: creator.id, commentsOff: true });

    expect(await addComment({ postId: post.id, userId: student.id, body: "nice" })).toHaveProperty("error");
  });

  it("can be deleted by their author or by the creator, but not by another student", async () => {
    const { creatorUser, creator, student } = await setup();
    const other = await makeUser();
    await db.enrollment.create({ data: { userId: other.id, courseId: (await db.course.findFirst()).id } });
    const post = await createPost({ creatorId: creator.id, body: "hi" });
    const mine = await addComment({ postId: post.id, userId: student.id, body: "mine" });
    const theirs = await addComment({ postId: post.id, userId: other.id, body: "theirs" });

    expect(await deleteComment({ commentId: mine.id, userId: other.id })).toHaveProperty("error");
    expect(await deleteComment({ commentId: mine.id, userId: student.id })).toMatchObject({ ok: true });
    expect(await deleteComment({ commentId: theirs.id, userId: creatorUser.id })).toMatchObject({ ok: true });
    expect(await db.postComment.count()).toBe(0);
  });

  it("show who is the creator and who may delete what", async () => {
    const { creatorUser, creator, student } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });
    await addComment({ postId: post.id, userId: student.id, body: "q" });
    await addComment({ postId: post.id, userId: creatorUser.id, body: "a" });

    const asStudent = await loadComments({ postId: post.id, userId: student.id });
    expect(asStudent.comments.map((c) => [c.byCreator, c.canDelete])).toEqual([[false, true], [true, false]]);
    const asCreator = await loadComments({ postId: post.id, userId: creatorUser.id });
    expect(asCreator.comments.every((c) => c.canDelete)).toBe(true);
  });
});

describe("views", () => {
  it("count once per student", async () => {
    const { creator, student, stranger } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "hi" });

    await recordView({ postId: post.id, userId: student.id });
    await recordView({ postId: post.id, userId: student.id });
    expect(await recordView({ postId: post.id, userId: stranger.id })).toEqual({ ok: false });
    expect(await db.postView.count()).toBe(1);
  });
});

describe("the creator's changes", () => {
  it("only work on the creator's own posts", async () => {
    const { creator } = await setup();
    const { creator: other } = await makeCreator();
    const post = await createPost({ creatorId: creator.id, body: "mine" });

    expect(await setPinned({ postId: post.id, creatorId: other.id, pinned: true })).toHaveProperty("error");
    expect(await updatePost({ postId: post.id, creatorId: other.id, body: "hacked", keepImageIds: [] })).toHaveProperty("error");
    expect(await deletePost({ postId: post.id, creatorId: other.id })).toHaveProperty("error");
    expect((await db.post.findUnique({ where: { id: post.id } })).body).toBe("mine");
  });

  it("edit text and images, and mark the post as edited", async () => {
    const { creator } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "first", imageUrls: ["https://x.test/a.png", "https://x.test/b.png"] });
    const [a] = await db.postImage.findMany({ where: { postId: post.id }, orderBy: { position: "asc" } });

    const res = await updatePost({ postId: post.id, creatorId: creator.id, body: "second", keepImageIds: [a.id], newImageUrls: ["https://x.test/c.png"] });

    expect(res).toMatchObject({ ok: true, removedUrls: ["https://x.test/b.png"] });
    const saved = await db.post.findUnique({ where: { id: post.id }, include: { images: { orderBy: { position: "asc" } } } });
    expect(saved.body).toBe("second");
    expect(saved.editedAt).not.toBeNull();
    expect(saved.images.map((i) => i.url)).toEqual(["https://x.test/a.png", "https://x.test/c.png"]);
  });

  it("refuse more than four images", async () => {
    const { creator } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "x", imageUrls: ["1", "2", "3", "4"].map((n) => `https://x.test/${n}.png`) });
    const kept = (await db.postImage.findMany({ where: { postId: post.id } })).map((i) => i.id);
    expect(await updatePost({ postId: post.id, creatorId: creator.id, body: "x", keepImageIds: kept, newImageUrls: ["https://x.test/5.png"] })).toHaveProperty("error");
  });

  it("take comments, likes, views and images with a deleted post", async () => {
    const { creator, student } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "bye", imageUrls: ["https://x.test/a.png"] });
    await addComment({ postId: post.id, userId: student.id, body: "c" });
    await toggleLike({ postId: post.id, userId: student.id });
    await recordView({ postId: post.id, userId: student.id });

    expect(await deletePost({ postId: post.id, creatorId: creator.id })).toMatchObject({ ok: true, removedUrls: ["https://x.test/a.png"] });
    expect(await db.postComment.count()).toBe(0);
    expect(await db.postLike.count()).toBe(0);
    expect(await db.postView.count()).toBe(0);
    expect(await db.postImage.count()).toBe(0);
  });
});

describe("timeAgo", () => {
  it("uses the shortest useful unit", () => {
    const now = new Date("2026-11-25T12:00:00Z");
    const ago = (ms) => timeAgo(new Date(now.getTime() - ms), now);
    expect(ago(10 * 1000)).toBe("now");
    expect(ago(5 * 60 * 1000)).toBe("5m");
    expect(ago(3 * 3600 * 1000)).toBe("3h");
    expect(ago(2 * 86400 * 1000)).toBe("2d");
    expect(ago(8 * 7 * 86400 * 1000)).toBe("8w");
    expect(ago(100 * 86400 * 1000)).toBe("3mo");
    expect(ago(20 * 86400 * 1000)).toBe("2w");
  });
});

describe("reposts", () => {
  it("show the original inside the new post, for students too", async () => {
    const { creator, student } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "the original", imageUrls: ["https://x.test/a.png"], publishAt: hours(-5) });

    const made = await createRepost({ creatorId: creator.id, postId: original.id, body: "worth a second look" });
    expect(made.ok).toBe(true);

    const feed = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" });
    const repost = feed.posts.find((p) => p.id === made.post.id);
    expect(repost).toMatchObject({ isRepost: true, body: "worth a second look" });
    expect(repost.repost).toMatchObject({ id: original.id, body: "the original", author: { name: expect.any(String) } });
    expect(repost.repost.images).toHaveLength(1);
    // The original is still a normal post.
    expect(feed.posts.find((p) => p.id === original.id).repost).toBeNull();
  });

  it("can be scheduled, and stay hidden from students until then", async () => {
    const { creator, student } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "o", publishAt: hours(-1) });
    await createRepost({ creatorId: creator.id, postId: original.id, publishAt: hours(4) });

    const feed = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" });
    expect(feed.posts.map((p) => p.id)).toEqual([original.id]);
  });

  it("are refused for a scheduled post or for another creator's post", async () => {
    const { creator } = await setup();
    const { creator: other } = await makeCreator();
    const waiting = await createPost({ creatorId: creator.id, body: "later", publishAt: hours(3) });
    const live = await createPost({ creatorId: creator.id, body: "live" });

    expect(await createRepost({ creatorId: creator.id, postId: waiting.id })).toHaveProperty("error");
    expect(await createRepost({ creatorId: other.id, postId: live.id })).toHaveProperty("error");
    expect(await db.post.count({ where: { isRepost: true } })).toBe(0);
  });

  it("never nest: reposting a repost shows the original", async () => {
    const { creator, student } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "first", publishAt: hours(-3) });
    const once = await createRepost({ creatorId: creator.id, postId: original.id, body: "one" });
    const twice = await createRepost({ creatorId: creator.id, postId: once.post.id, body: "two" });

    expect(twice.post.repostOfId).toBe(original.id);
    const feed = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" });
    expect(feed.posts.find((p) => p.id === twice.post.id).repost.id).toBe(original.id);
  });

  it("stay when the original is deleted, and say it is gone", async () => {
    const { creator, student } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "going away", publishAt: hours(-2) });
    const made = await createRepost({ creatorId: creator.id, postId: original.id, body: "my note" });

    await deletePost({ postId: original.id, creatorId: creator.id });

    const feed = await loadFeed({ creatorId: creator.id, viewerId: student.id, mode: "student" });
    expect(feed.posts).toHaveLength(1);
    expect(feed.posts[0]).toMatchObject({ id: made.post.id, body: "my note", repost: { missing: true } });
    // A repost whose original is gone cannot be reposted again.
    expect(await createRepost({ creatorId: creator.id, postId: made.post.id })).toHaveProperty("error");
  });

  it("may have an empty caption, which a normal post may not", () => {
    expect(repostCaptionSchema.safeParse("   ").success).toBe(true);
    expect(postTextSchema.safeParse("   ").success).toBe(false);
  });
});
