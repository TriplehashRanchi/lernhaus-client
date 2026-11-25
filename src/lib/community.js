import { db } from "@/lib/db";
import { studentDisplayName } from "@/lib/certificates";

// The community feed. One feed per creator: the creator writes posts, their students (anyone enrolled
// in one of the creator's courses) read, like and comment. Everything here takes explicit user ids and
// checks access itself, so the server actions stay thin and the rules can be tested without a login.

export { COMMENT_MAX, COMMENTS_PAGE, MAX_IMAGES, PAGE_SIZE, POST_MAX, commentTextSchema, postTextSchema, repostCaptionSchema, timeAgo } from "@/lib/community-text";
import { COMMENTS_PAGE, MAX_IMAGES, PAGE_SIZE } from "@/lib/community-text";

// ---------------------------------------------------------------- access

// The creators whose feed this student may read: the ones they have bought a course from.
export function creatorsOfStudent(userId) {
  return db.creator.findMany({
    where: { courses: { some: { enrollments: { some: { userId } } } } },
    select: { id: true, displayName: true, avatarUrl: true },
    orderBy: { displayName: "asc" },
  });
}

export async function isStudentOf(userId, creatorId) {
  const found = await db.enrollment.findFirst({ where: { userId, course: { creatorId } }, select: { id: true } });
  return Boolean(found);
}

// What this person is to a post: "creator" (they own the feed), "student" (they can read it) or null.
async function roleFor(userId, creatorId) {
  const creator = await db.creator.findUnique({ where: { id: creatorId }, select: { userId: true } });
  if (!creator) return null;
  if (creator.userId === userId) return "creator";
  return (await isStudentOf(userId, creatorId)) ? "student" : null;
}

// ---------------------------------------------------------------- reading

const postInclude = {
  images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
  creator: { select: { displayName: true, avatarUrl: true } },
  // The post inside a repost.
  repostOf: {
    select: {
      id: true,
      body: true,
      publishAt: true,
      images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
      creator: { select: { displayName: true, avatarUrl: true } },
    },
  },
  _count: { select: { likes: true, comments: true, views: true } },
};

function shape(p, { likedIds, now }) {
  return {
    id: p.id,
    body: p.body,
    pinned: p.pinned,
    commentsOff: p.commentsOff,
    publishAt: p.publishAt,
    editedAt: p.editedAt,
    scheduled: p.publishAt > now,
    isRepost: p.isRepost,
    // null for a normal post; { missing: true } when the original was deleted; otherwise the original.
    repost: p.isRepost
      ? p.repostOf
        ? { id: p.repostOf.id, body: p.repostOf.body, publishAt: p.repostOf.publishAt, images: p.repostOf.images, author: { name: p.repostOf.creator.displayName, avatarUrl: p.repostOf.creator.avatarUrl } }
        : { missing: true }
      : null,
    images: p.images,
    author: { name: p.creator.displayName, avatarUrl: p.creator.avatarUrl },
    likes: p._count.likes,
    comments: p._count.comments,
    views: p._count.views,
    likedByMe: likedIds.has(p.id),
  };
}

// One page of a creator's feed.
//   mode "student": only posts whose time has come. Pinned first, then newest.
//   mode "creator": filter "all" (live and scheduled), "pinned" or "scheduled" (soonest first).
// The caller has already checked who is asking. Returns { posts, hasMore }.
export async function loadFeed({ creatorId, viewerId, mode, filter = "all", skip = 0, take = PAGE_SIZE, now = new Date() }) {
  let where;
  let orderBy = [{ pinned: "desc" }, { publishAt: "desc" }];
  if (mode === "student") where = { creatorId, publishAt: { lte: now } };
  else if (filter === "scheduled") {
    where = { creatorId, publishAt: { gt: now } };
    orderBy = [{ publishAt: "asc" }];
  } else if (filter === "pinned") where = { creatorId, pinned: true, publishAt: { lte: now } };
  else where = { creatorId };

  const rows = await db.post.findMany({ where, orderBy, skip, take: take + 1, include: postInclude });
  const page = rows.slice(0, take);
  const liked = page.length
    ? await db.postLike.findMany({ where: { userId: viewerId, postId: { in: page.map((p) => p.id) } }, select: { postId: true } })
    : [];
  const likedIds = new Set(liked.map((l) => l.postId));
  return { posts: page.map((p) => shape(p, { likedIds, now })), hasMore: rows.length > take };
}

// A single post for its own page, or null when this person may not see it.
export async function loadPost({ postId, userId, now = new Date() }) {
  const p = await db.post.findUnique({ where: { id: postId }, include: postInclude });
  if (!p) return null;
  const role = await roleFor(userId, p.creatorId);
  if (!role) return null;
  if (role === "student" && p.publishAt > now) return null; // scheduled posts are the creator's alone
  const liked = await db.postLike.findUnique({ where: { postId_userId: { postId, userId } }, select: { postId: true } });
  return { role, post: shape(p, { likedIds: new Set(liked ? [postId] : []), now }) };
}

// The comments under a post, oldest first. Each says whether it is the creator's, and whether the
// viewer may delete it (their own, or any comment when they own the feed).
export async function loadComments({ postId, userId, skip = 0, take = COMMENTS_PAGE, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true, creator: { select: { userId: true, displayName: true, avatarUrl: true } } } });
  if (!post) return null;
  const role = await roleFor(userId, post.creatorId);
  if (!role || (role === "student" && post.publishAt > now)) return null;

  const rows = await db.postComment.findMany({
    where: { postId },
    orderBy: { createdAt: "asc" },
    skip,
    take: take + 1,
    include: { user: { select: { name: true, email: true, avatarUrl: true } } },
  });
  const page = rows.slice(0, take);
  return {
    comments: page.map((c) => ({
      id: c.id,
      body: c.body,
      createdAt: c.createdAt,
      byCreator: c.userId === post.creator.userId,
      // The creator shows under their creator name and picture, students under their own.
      authorName: c.userId === post.creator.userId ? post.creator.displayName : studentDisplayName(c.user),
      avatarUrl: c.userId === post.creator.userId ? post.creator.avatarUrl : c.user.avatarUrl,
      canDelete: role === "creator" || c.userId === userId,
    })),
    hasMore: rows.length > take,
  };
}

// ---------------------------------------------------------------- the creator's changes

// `imageUrls` are public addresses already uploaded by the caller.
export function createPost({ creatorId, body, imageUrls = [], publishAt = new Date() }) {
  return db.post.create({
    data: {
      creatorId,
      body,
      publishAt,
      images: { create: imageUrls.slice(0, MAX_IMAGES).map((url, position) => ({ url, position })) },
    },
  });
}

// A repost: a new post by the creator that shows one of their earlier posts inside it, with an optional
// caption. Only a post that is live can be reposted. Reposting a repost shows the original, so a repost
// never nests inside another one. Returns { ok, post } or { error }.
export async function createRepost({ creatorId, postId, body = "", publishAt = new Date(), now = new Date() }) {
  const target = await db.post.findFirst({ where: { id: postId, creatorId }, select: { id: true, publishAt: true, isRepost: true, repostOfId: true } });
  if (!target) return { error: "This post no longer exists." };
  if (target.publishAt > now) return { error: "A post can be reposted once it is live." };
  let originalId = target.id;
  if (target.isRepost) {
    if (!target.repostOfId) return { error: "The original of this post was deleted, so it cannot be reposted." };
    originalId = target.repostOfId;
  }
  const post = await db.post.create({ data: { creatorId, body, publishAt, isRepost: true, repostOfId: originalId } });
  return { ok: true, post };
}

// Loads a post the creator owns, or null.
export const ownPost = (postId, creatorId) => db.post.findFirst({ where: { id: postId, creatorId }, include: { images: { orderBy: { position: "asc" } } } });

export async function updatePost({ postId, creatorId, body, publishAt, keepImageIds, newImageUrls = [] }) {
  const post = await ownPost(postId, creatorId);
  if (!post) return { error: "This post no longer exists." };
  const keep = post.images.filter((i) => keepImageIds.includes(i.id));
  if (keep.length + newImageUrls.length > MAX_IMAGES) return { error: `A post can have up to ${MAX_IMAGES} images.` };
  const removed = post.images.filter((i) => !keepImageIds.includes(i.id));

  await db.$transaction([
    db.postImage.deleteMany({ where: { id: { in: removed.map((i) => i.id) } } }),
    db.postImage.createMany({ data: newImageUrls.map((url, i) => ({ postId, url, position: keep.length + i })) }),
    db.post.update({ where: { id: postId }, data: { body, ...(publishAt ? { publishAt } : {}), editedAt: new Date() } }),
  ]);
  return { ok: true, removedUrls: removed.map((i) => i.url) };
}

export async function setPinned({ postId, creatorId, pinned }) {
  const done = await db.post.updateMany({ where: { id: postId, creatorId }, data: { pinned } });
  return done.count ? { ok: true } : { error: "This post no longer exists." };
}

export async function setCommentsOff({ postId, creatorId, commentsOff }) {
  const done = await db.post.updateMany({ where: { id: postId, creatorId }, data: { commentsOff } });
  return done.count ? { ok: true } : { error: "This post no longer exists." };
}

// Deletes the post with its comments, likes and views. Returns the image addresses so the caller can
// remove the files.
export async function deletePost({ postId, creatorId }) {
  const post = await ownPost(postId, creatorId);
  if (!post) return { error: "This post no longer exists." };
  await db.post.delete({ where: { id: postId } });
  return { ok: true, removedUrls: post.images.map((i) => i.url) };
}

// ---------------------------------------------------------------- students (and the creator's replies)

// Likes or unlikes. Only students can like, and only posts that are live.
export async function toggleLike({ postId, userId, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true } });
  if (!post || post.publishAt > now || !(await isStudentOf(userId, post.creatorId))) return { error: "You cannot like this post." };
  const key = { postId_userId: { postId, userId } };
  const existing = await db.postLike.findUnique({ where: key });
  let liked;
  if (existing) {
    await db.postLike.deleteMany({ where: { postId, userId } });
    liked = false;
  } else {
    // A double click can send two likes at once; the second one changes nothing.
    await db.postLike.createMany({ data: [{ postId, userId }], skipDuplicates: true });
    liked = true;
  }
  return { ok: true, liked, likes: await db.postLike.count({ where: { postId } }) };
}

// A comment from a student of the creator, or from the creator. Refused when comments are off or the
// post is not live yet.
export async function addComment({ postId, userId, body, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true, commentsOff: true } });
  if (!post) return { error: "This post no longer exists." };
  const role = await roleFor(userId, post.creatorId);
  if (!role || post.publishAt > now) return { error: "You cannot comment on this post." };
  if (post.commentsOff) return { error: "Comments are turned off for this post." };
  const comment = await db.postComment.create({ data: { postId, userId, body } });
  return { ok: true, id: comment.id, comments: await db.postComment.count({ where: { postId } }) };
}

// A person deletes their own comment; the creator deletes any comment under their posts.
export async function deleteComment({ commentId, userId }) {
  const comment = await db.postComment.findUnique({ where: { id: commentId }, select: { id: true, userId: true, postId: true, post: { select: { creator: { select: { userId: true } } } } } });
  if (!comment) return { error: "This comment no longer exists." };
  if (comment.userId !== userId && comment.post.creator.userId !== userId) return { error: "You cannot delete this comment." };
  await db.postComment.delete({ where: { id: commentId } });
  return { ok: true, comments: await db.postComment.count({ where: { postId: comment.postId } }) };
}

// Counts a student's first look at a post. Safe to call again and again.
export async function recordView({ postId, userId, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true } });
  if (!post || post.publishAt > now || !(await isStudentOf(userId, post.creatorId))) return { ok: false };
  await db.postView.createMany({ data: [{ postId, userId }], skipDuplicates: true });
  return { ok: true };
}
