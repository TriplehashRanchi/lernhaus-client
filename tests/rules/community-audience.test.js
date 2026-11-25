import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addComment, createPost, createRepost, deletePost, loadComments, loadFeed, loadPost, loadStudentFeed, recordView, resolveAudience, toggleLike, updatePost } from "@/lib/community";
import { resetDb, makeCreator, makeUser } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

// A creator with two courses, a student of each, a student of both, and a stranger.
async function setup() {
  const { user: creatorUser, creator } = await makeCreator();
  const course = (slug) => db.course.create({ data: { creatorId: creator.id, slug, title: slug, status: "PUBLISHED" } });
  const photo = await course("photography");
  const aqua = await course("aquascaping");
  const enrol = async (courseIds) => {
    const user = await makeUser();
    for (const courseId of courseIds) await db.enrollment.create({ data: { userId: user.id, courseId } });
    return user;
  };
  return { creatorUser, creator, photo, aqua, photoStudent: await enrol([photo.id]), aquaStudent: await enrol([aqua.id]), bothStudent: await enrol([photo.id, aqua.id]), stranger: await makeUser() };
}

const forCourses = (...courses) => ({ all: false, courseIds: courses.map((c) => c.id) });
const bodies = async (creator, viewer) => (await loadFeed({ creatorId: creator.id, viewerId: viewer.id, mode: "student" })).posts.map((p) => p.body);

describe("who a post is for", () => {
  it("goes to every student when nothing is chosen", async () => {
    const { creator, photoStudent, aquaStudent } = await setup();
    await createPost({ creatorId: creator.id, body: "hello all" });
    expect(await bodies(creator, photoStudent)).toEqual(["hello all"]);
    expect(await bodies(creator, aquaStudent)).toEqual(["hello all"]);
  });

  it("goes only to students of the chosen courses", async () => {
    const { creator, photo, photoStudent, aquaStudent, bothStudent } = await setup();
    await createPost({ creatorId: creator.id, body: "photography live class", audience: forCourses(photo) });
    expect(await bodies(creator, photoStudent)).toEqual(["photography live class"]);
    expect(await bodies(creator, bothStudent)).toEqual(["photography live class"]);
    expect(await bodies(creator, aquaStudent)).toEqual([]);
  });

  it("goes to a student of any one of several chosen courses, and shows once", async () => {
    const { creator, photo, aqua, aquaStudent, bothStudent } = await setup();
    await createPost({ creatorId: creator.id, body: "both", audience: forCourses(photo, aqua) });
    expect(await bodies(creator, aquaStudent)).toEqual(["both"]);
    expect(await bodies(creator, bothStudent)).toEqual(["both"]); // not twice
  });

  it("is always visible to the creator", async () => {
    const { creatorUser, creator, photo } = await setup();
    await createPost({ creatorId: creator.id, body: "targeted", audience: forCourses(photo) });
    const feed = await loadFeed({ creatorId: creator.id, viewerId: creatorUser.id, mode: "creator" });
    expect(feed.posts[0]).toMatchObject({ body: "targeted", audience: { all: false, courses: [{ id: photo.id, title: "photography" }] } });
  });

  it("stays for the chosen courses even if one of them is deleted, instead of turning into a post for everyone", async () => {
    const { creator, photo, aqua, photoStudent, aquaStudent } = await setup();
    await createPost({ creatorId: creator.id, body: "photo only", audience: forCourses(photo) });
    await db.course.delete({ where: { id: photo.id } });
    expect(await bodies(creator, aquaStudent)).toEqual([]);
    expect(await bodies(creator, photoStudent)).toEqual([]); // enrolment went with the course
    void aqua;
  });

  it("follows enrolment: a student who buys the course sees it, one who loses access does not", async () => {
    const { creator, photo, aqua, aquaStudent } = await setup();
    await createPost({ creatorId: creator.id, body: "photo only", audience: forCourses(photo) });
    expect(await bodies(creator, aquaStudent)).toEqual([]);
    await db.enrollment.create({ data: { userId: aquaStudent.id, courseId: photo.id } });
    expect(await bodies(creator, aquaStudent)).toEqual(["photo only"]);
    await db.enrollment.deleteMany({ where: { userId: aquaStudent.id, courseId: photo.id } });
    expect(await bodies(creator, aquaStudent)).toEqual([]);
    void aqua;
  });
});

describe("a post that is not meant for a student", () => {
  it("cannot be opened, liked, commented on, or counted by them", async () => {
    const { creator, photo, aquaStudent, photoStudent } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "photo only", audience: forCourses(photo) });

    expect(await loadPost({ postId: post.id, userId: aquaStudent.id })).toBeNull();
    expect(await loadComments({ postId: post.id, userId: aquaStudent.id })).toBeNull();
    expect(await toggleLike({ postId: post.id, userId: aquaStudent.id })).toHaveProperty("error");
    expect(await addComment({ postId: post.id, userId: aquaStudent.id, body: "hi" })).toHaveProperty("error");
    expect(await recordView({ postId: post.id, userId: aquaStudent.id })).toEqual({ ok: false });
    expect(await db.postLike.count()).toBe(0);
    expect(await db.postComment.count()).toBe(0);
    expect(await db.postView.count()).toBe(0);

    // The students it is for can do all of it.
    expect(await loadPost({ postId: post.id, userId: photoStudent.id })).not.toBeNull();
    expect(await toggleLike({ postId: post.id, userId: photoStudent.id })).toMatchObject({ ok: true });
    expect(await addComment({ postId: post.id, userId: photoStudent.id, body: "hi" })).toMatchObject({ ok: true });
  });

  it("still lets the creator comment on it", async () => {
    const { creatorUser, creator, photo } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "photo only", audience: forCourses(photo) });
    expect(await addComment({ postId: post.id, userId: creatorUser.id, body: "reply" })).toMatchObject({ ok: true });
  });
});

describe("choosing the audience", () => {
  it("accepts only the creator's own courses, and needs at least one when choosing courses", async () => {
    const { creator, photo } = await setup();
    const { creator: other } = await makeCreator();
    const foreign = await db.course.create({ data: { creatorId: other.id, slug: "foreign", title: "Foreign", status: "PUBLISHED" } });

    expect(await resolveAudience(creator.id, undefined)).toEqual({ all: true, courseIds: [] });
    expect(await resolveAudience(creator.id, { all: true, courseIds: [photo.id] })).toEqual({ all: true, courseIds: [] });
    expect(await resolveAudience(creator.id, { all: false, courseIds: [photo.id, foreign.id] })).toEqual({ all: false, courseIds: [photo.id] });
    expect(await resolveAudience(creator.id, { all: false, courseIds: [foreign.id] })).toHaveProperty("error");
    expect(await resolveAudience(creator.id, { all: false, courseIds: [] })).toHaveProperty("error");
  });

  it("can be changed later, in both directions", async () => {
    const { creator, photo, aqua, photoStudent, aquaStudent } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "first" });
    expect(await bodies(creator, aquaStudent)).toEqual(["first"]);

    await updatePost({ postId: post.id, creatorId: creator.id, body: "first", keepImageIds: [], audience: forCourses(photo) });
    expect(await bodies(creator, aquaStudent)).toEqual([]);
    expect(await bodies(creator, photoStudent)).toEqual(["first"]);

    await updatePost({ postId: post.id, creatorId: creator.id, body: "first", keepImageIds: [], audience: forCourses(aqua) });
    expect(await bodies(creator, aquaStudent)).toEqual(["first"]);
    expect(await bodies(creator, photoStudent)).toEqual([]);

    await updatePost({ postId: post.id, creatorId: creator.id, body: "first", keepImageIds: [], audience: { all: true, courseIds: [] } });
    expect(await bodies(creator, photoStudent)).toEqual(["first"]);
    expect(await db.postCourse.count()).toBe(0);
  });

  it("is kept when the post is edited without touching the audience", async () => {
    const { creator, photo, aquaStudent } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "first", audience: forCourses(photo) });
    await updatePost({ postId: post.id, creatorId: creator.id, body: "edited", keepImageIds: [] });
    expect(await bodies(creator, aquaStudent)).toEqual([]);
  });
});

describe("reposts and the audience", () => {
  it("are for the same people as the post inside them", async () => {
    const { creator, photo, photoStudent, aquaStudent } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "photo only", audience: forCourses(photo) });
    const made = await createRepost({ creatorId: creator.id, postId: original.id, body: "again" });

    expect(await bodies(creator, aquaStudent)).toEqual([]); // the original is not leaked through the repost
    expect(await bodies(creator, photoStudent)).toContain("again");
    expect(made.post.audienceAll).toBe(false);
  });

  it("follow the original when its audience changes", async () => {
    const { creator, photo, photoStudent, aquaStudent } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "open" });
    await createRepost({ creatorId: creator.id, postId: original.id, body: "again" });
    expect(await bodies(creator, aquaStudent)).toHaveLength(2);

    await updatePost({ postId: original.id, creatorId: creator.id, body: "open", keepImageIds: [], audience: forCourses(photo) });
    expect(await bodies(creator, aquaStudent)).toEqual([]);
    expect(await bodies(creator, photoStudent)).toHaveLength(2);
  });

  it("cannot have their own audience set", async () => {
    const { creator, photo, aquaStudent } = await setup();
    const original = await createPost({ creatorId: creator.id, body: "open" });
    const made = await createRepost({ creatorId: creator.id, postId: original.id, body: "again" });
    await updatePost({ postId: made.post.id, creatorId: creator.id, body: "again", keepImageIds: [], audience: forCourses(photo) });
    expect(await bodies(creator, aquaStudent)).toHaveLength(2);
  });
});

describe("a student's combined feed", () => {
  it("mixes the posts of every creator they learn from, newest first, and no one else's", async () => {
    const { creator, photo, photoStudent } = await setup();
    const { creator: second } = await makeCreator();
    const course = await db.course.create({ data: { creatorId: second.id, slug: "second", title: "Second", status: "PUBLISHED" } });
    await db.enrollment.create({ data: { userId: photoStudent.id, courseId: course.id } });
    const { creator: unrelated } = await makeCreator();

    const hoursAgo = (n) => new Date(Date.now() - n * 60 * 60 * 1000);
    await createPost({ creatorId: creator.id, body: "first creator, old", publishAt: hoursAgo(5) });
    await createPost({ creatorId: second.id, body: "second creator, newer", publishAt: hoursAgo(2) });
    await createPost({ creatorId: unrelated.id, body: "not mine", publishAt: hoursAgo(1) });
    void photo;

    const feed = await loadStudentFeed({ userId: photoStudent.id });
    expect(feed.posts.map((p) => p.body)).toEqual(["second creator, newer", "first creator, old"]);
    expect(feed.posts.map((p) => p.author.name)).toHaveLength(2);
  });

  it("still hides what is not meant for them, and pages through everything", async () => {
    const { creator, photo, aquaStudent } = await setup();
    await createPost({ creatorId: creator.id, body: "photo only", audience: forCourses(photo) });
    for (let i = 0; i < 3; i++) await createPost({ creatorId: creator.id, body: `open ${i}`, publishAt: new Date(Date.now() - (i + 1) * 60_000) });

    const first = await loadStudentFeed({ userId: aquaStudent.id, take: 2 });
    expect(first.hasMore).toBe(true);
    const rest = await loadStudentFeed({ userId: aquaStudent.id, skip: 2, take: 2 });
    expect([...first.posts, ...rest.posts].map((p) => p.body).sort()).toEqual(["open 0", "open 1", "open 2"]);
  });

  it("is empty for someone who has bought nothing", async () => {
    const { creator, stranger } = await setup();
    await createPost({ creatorId: creator.id, body: "hi" });
    expect(await loadStudentFeed({ userId: stranger.id })).toEqual({ posts: [], hasMore: false });
  });
});

describe("deleting a targeted post", () => {
  it("removes its course links too", async () => {
    const { creator, photo } = await setup();
    const post = await createPost({ creatorId: creator.id, body: "x", audience: forCourses(photo) });
    expect(await db.postCourse.count()).toBe(1);
    await deletePost({ postId: post.id, creatorId: creator.id });
    expect(await db.postCourse.count()).toBe(0);
  });
});
