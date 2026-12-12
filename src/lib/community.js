import { staffRole, teamMemberName, teamUserIds } from "@/lib/team";
import { db } from "@/lib/db";
import { notBlocked } from "@/lib/blocks";
import { studentDisplayName } from "@/lib/certificates";
import { channelAccessFilter, loadChannel } from "@/lib/channels";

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

// A post is for everyone, or only for students of the courses chosen for it. This is the condition a
// student has to meet; the creator is not held to it. Use it in a query's `where` for a student.
function audienceFilter(userId) {
  return { OR: [{ audienceAll: true }, { courses: { some: { course: { enrollments: { some: { userId } } } } } }] };
}

// A post in a channel is only for the channel's members, on top of the post's own audience. A post on the main
// feed (no channel) has no such limit.
function channelGate(userId) {
  return { OR: [{ channelId: null }, { channel: channelAccessFilter(userId) }] };
}

// Whether this student is in the post's audience (and in its channel, if it has one).
async function studentSees(postId, userId) {
  return (await db.post.count({ where: { id: postId, AND: [audienceFilter(userId), channelGate(userId)] } })) > 0;
}

// Checks an audience the creator chose: { all: true } or { all: false, courseIds: [...] }. Only the
// creator's own courses count, and "selected courses" needs at least one. Returns { all, courseIds } or { error }.
export async function resolveAudience(creatorId, audience) {
  if (!audience || audience.all !== false) return { all: true, courseIds: [] };
  const wanted = [...new Set((audience.courseIds ?? []).filter((v) => typeof v === "string"))];
  const own = wanted.length ? await db.course.findMany({ where: { creatorId, id: { in: wanted } }, select: { id: true } }) : [];
  if (own.length === 0) return { error: "Choose at least one course, or show the post to everyone." };
  return { all: false, courseIds: own.map((c) => c.id) };
}

const audienceData = (a) => ({ audienceAll: a.all, courses: { create: a.courseIds.map((courseId) => ({ courseId })) } });

// What this person is to a post: "creator" (they own the feed), "student" (they can read it) or null.
async function roleFor(userId, creatorId) {
  const creator = await db.creator.findUnique({ where: { id: creatorId }, select: { userId: true } });
  if (!creator) return null;
  // The owner and team members with Community run the feed alike.
  if (creator.userId === userId || (await staffRole(userId, creatorId))) return "creator";
  return (await isStudentOf(userId, creatorId)) ? "student" : null;
}

// ---------------------------------------------------------------- reading

const postInclude = {
  images: { orderBy: { position: "asc" }, select: { id: true, url: true } },
  creator: { select: { displayName: true, avatarUrl: true } },
  courses: { select: { courseId: true, course: { select: { title: true } } } },
  channel: { select: { id: true, name: true, emoji: true } },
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
    // Who the post is for: everyone, or the listed courses.
    audience: { all: p.audienceAll, courses: p.courses.map((c) => ({ id: c.courseId, title: c.course.title })) },
    // The channel it was written in, or null for the main feed.
    channel: p.channel ? { id: p.channel.id, name: p.channel.name, emoji: p.channel.emoji } : null,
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
//   For a student, `creatorIds` (instead of `creatorId`) reads several creators' feeds as one.
//   `channelId` reads one channel's posts instead of the main feed's (the caller has already checked access to it).
export async function loadFeed({ creatorId, creatorIds, viewerId, mode, filter = "all", channelId = null, skip = 0, take = PAGE_SIZE, now = new Date() }) {
  let where;
  let orderBy = [{ pinned: "desc" }, { publishAt: "desc" }];
  if (mode === "student") where = { creatorId: creatorIds ? { in: creatorIds } : creatorId, channelId, publishAt: { lte: now }, ...audienceFilter(viewerId) };
  else if (filter === "scheduled") {
    where = { creatorId, channelId, publishAt: { gt: now } };
    orderBy = [{ publishAt: "asc" }];
  } else if (filter === "pinned") where = { creatorId, channelId, pinned: true, publishAt: { lte: now } };
  else where = { creatorId, channelId };

  const rows = await db.post.findMany({ where, orderBy, skip, take: take + 1, include: postInclude });
  const page = rows.slice(0, take);
  const liked = page.length
    ? await db.postLike.findMany({ where: { userId: viewerId, postId: { in: page.map((p) => p.id) } }, select: { postId: true } })
    : [];
  const likedIds = new Set(liked.map((l) => l.postId));
  return { posts: page.map((p) => shape(p, { likedIds, now })), hasMore: rows.length > take };
}

// A student's whole feed: the posts of every creator they have bought a course from, in one list (pinned
// first, then newest), each post meant for them. The creators come from their enrolments, never from the caller.
export async function loadStudentFeed({ userId, skip = 0, take = PAGE_SIZE, now = new Date() }) {
  const creators = await creatorsOfStudent(userId);
  if (creators.length === 0) return { posts: [], hasMore: false };
  return loadFeed({ creatorIds: creators.map((c) => c.id), viewerId: userId, mode: "student", skip, take, now });
}

// One page of a channel's posts for the person asking, or null when they may not open the channel. The creator
// sees all of it (live and scheduled, with the filters); a student only the live posts.
export async function loadChannelFeed({ channelId, userId, filter = "all", skip = 0, take = PAGE_SIZE, now = new Date() }) {
  const found = await loadChannel({ channelId, userId });
  if (!found) return null;
  const { role, channel } = found;
  return loadFeed({ creatorId: channel.creatorId, viewerId: userId, mode: role === "creator" ? "creator" : "student", filter, channelId, skip, take, now });
}

// A single post for its own page, or null when this person may not see it.
export async function loadPost({ postId, userId, now = new Date() }) {
  const p = await db.post.findUnique({ where: { id: postId }, include: postInclude });
  if (!p) return null;
  const role = await roleFor(userId, p.creatorId);
  if (!role) return null;
  if (role === "student" && p.publishAt > now) return null; // scheduled posts are the creator's alone
  if (role === "student" && !(await studentSees(postId, userId))) return null; // not meant for this student
  const liked = await db.postLike.findUnique({ where: { postId_userId: { postId, userId } }, select: { postId: true } });
  return { role, post: shape(p, { likedIds: new Set(liked ? [postId] : []), now }) };
}

// The comments under a post, oldest first, each with its replies (a page counts comments, not replies). Each says whether it is the creator's, and whether the
// viewer may delete it (their own, or any comment when they own the feed).
export async function loadComments({ postId, userId, skip = 0, take = COMMENTS_PAGE, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true, creator: { select: { userId: true, displayName: true, avatarUrl: true } } } });
  if (!post) return null;
  const role = await roleFor(userId, post.creatorId);
  if (!role || (role === "student" && post.publishAt > now)) return null;
  if (role === "student" && !(await studentSees(postId, userId))) return null;

  // Comments by people this viewer blocked are left out.
  const visible = await notBlocked(userId);
  const withUser = { user: { select: { name: true, email: true, avatarUrl: true } } };
  const rows = await db.postComment.findMany({
    where: { postId, parentId: null, ...visible },
    orderBy: { createdAt: "asc" },
    skip,
    take: take + 1,
    include: { ...withUser, replies: { where: visible, orderBy: { createdAt: "asc" }, include: withUser } },
  });
  const page = rows.slice(0, take);
  const teamIds = await teamUserIds(post.creatorId);
  const shown = (c) => {
    const byOwner = c.userId === post.creator.userId;
    const byTeam = !byOwner && teamIds.has(c.userId);
    return {
      id: c.id,
      authorId: c.userId,
      mine: c.userId === userId,
      body: c.body,
      createdAt: c.createdAt,
      byCreator: byOwner || byTeam,
      byTeam,
      // The creator shows under their creator name and picture, team members and students under their own.
      authorName: byOwner ? post.creator.displayName : byTeam ? teamMemberName(c.user) : studentDisplayName(c.user),
      avatarUrl: byOwner ? post.creator.avatarUrl : c.user.avatarUrl,
      canDelete: role === "creator" || c.userId === userId,
    };
  };
  return {
    comments: page.map((c) => ({ ...shown(c), replies: (c.replies ?? []).map(shown) })),
    hasMore: rows.length > take,
  };
}

// ---------------------------------------------------------------- the creator's changes

// `imageUrls` are public addresses already uploaded by the caller.
// `audience` is what resolveAudience returned (everyone by default).
// `channelId` (one of the creator's own channels, checked by the caller) puts the post in that channel; a channel
// decides who sees its posts, so the post itself is then for everyone in it.
export function createPost({ creatorId, body, imageUrls = [], publishAt = new Date(), audience = { all: true, courseIds: [] }, channelId = null }) {
  return db.post.create({
    data: {
      creatorId,
      channelId,
      body,
      publishAt,
      ...audienceData(audience),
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
  // A repost is for the same people as the post inside it, so it can never show that post to anyone who
  // was not meant to see it.
  const original = await db.post.findUnique({ where: { id: originalId }, select: { audienceAll: true, channelId: true, courses: { select: { courseId: true } } } });
  const audience = { all: original.audienceAll, courseIds: original.courses.map((c) => c.courseId) };
  // It is written in the same place as the post inside it.
  const post = await db.post.create({ data: { creatorId, channelId: original.channelId, body, publishAt, isRepost: true, repostOfId: originalId, ...audienceData(audience) } });
  return { ok: true, post };
}

// Loads a post the creator owns, or null.
export const ownPost = (postId, creatorId) => db.post.findFirst({ where: { id: postId, creatorId }, include: { images: { orderBy: { position: "asc" } } } });

// `audience` (from resolveAudience) changes who the post is for; leave it out to keep it. A repost always
// follows the post inside it, so its own audience cannot be changed, and changing a post's audience
// changes it for the reposts of that post too.
export async function updatePost({ postId, creatorId, body, publishAt, keepImageIds, newImageUrls = [], audience }) {
  const post = await ownPost(postId, creatorId);
  if (!post) return { error: "This post no longer exists." };
  const keep = post.images.filter((i) => keepImageIds.includes(i.id));
  if (keep.length + newImageUrls.length > MAX_IMAGES) return { error: `A post can have up to ${MAX_IMAGES} images.` };
  const removed = post.images.filter((i) => !keepImageIds.includes(i.id));

  const audienceWrites = [];
  if (audience && !post.isRepost) {
    const ids = [postId, ...(await db.post.findMany({ where: { repostOfId: postId, creatorId }, select: { id: true } })).map((r) => r.id)];
    audienceWrites.push(
      db.postCourse.deleteMany({ where: { postId: { in: ids } } }),
      db.postCourse.createMany({ data: ids.flatMap((id) => audience.courseIds.map((courseId) => ({ postId: id, courseId }))) }),
      db.post.updateMany({ where: { id: { in: ids } }, data: { audienceAll: audience.all } })
    );
  }

  await db.$transaction([
    ...audienceWrites,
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

// Likes or unlikes a live post: a student who can see it, or the creator and their community team.
export async function toggleLike({ postId, userId, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true } });
  const role = post && post.publishAt <= now ? await roleFor(userId, post.creatorId) : null;
  if (!role || (role === "student" && !(await studentSees(postId, userId)))) return { error: "You cannot like this post." };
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
export async function addComment({ postId, userId, body, parentId = null, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true, commentsOff: true } });
  if (!post) return { error: "This post no longer exists." };
  const role = await roleFor(userId, post.creatorId);
  if (!role || post.publishAt > now || (role === "student" && !(await studentSees(postId, userId)))) return { error: "You cannot comment on this post." };
  if (post.commentsOff) return { error: "Comments are turned off for this post." };
  // A reply to a reply joins the same thread, so there is only ever one level.
  let threadId = null;
  if (parentId) {
    const parent = await db.postComment.findFirst({ where: { id: parentId, postId }, select: { id: true, parentId: true } });
    if (!parent) return { error: "The comment you are replying to no longer exists." };
    threadId = parent.parentId ?? parent.id;
  }
  const comment = await db.postComment.create({ data: { postId, userId, body, parentId: threadId } });
  return { ok: true, id: comment.id, comments: await db.postComment.count({ where: { postId } }) };
}

// A person deletes their own comment; the creator deletes any comment under their posts.
export async function deleteComment({ commentId, userId }) {
  const comment = await db.postComment.findUnique({ where: { id: commentId }, select: { id: true, userId: true, postId: true, post: { select: { creatorId: true } } } });
  if (!comment) return { error: "This comment no longer exists." };
  if (comment.userId !== userId && !(await staffRole(userId, comment.post.creatorId))) return { error: "You cannot delete this comment." };
  const replies = await db.postComment.findMany({ where: { parentId: commentId }, select: { id: true } });
  await db.postComment.delete({ where: { id: commentId } });
  return { ok: true, removedIds: [commentId, ...replies.map((r) => r.id)], comments: await db.postComment.count({ where: { postId: comment.postId } }) };
}

// Counts a student's first look at a post. Safe to call again and again.
export async function recordView({ postId, userId, now = new Date() }) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, publishAt: true } });
  if (!post || post.publishAt > now || !(await isStudentOf(userId, post.creatorId)) || !(await studentSees(postId, userId))) return { ok: false };
  await db.postView.createMany({ data: [{ postId, userId }], skipDuplicates: true });
  return { ok: true };
}
