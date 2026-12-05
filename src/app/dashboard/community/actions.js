"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_IMAGES, createPost, createRepost, deletePost, loadChannelFeed, loadFeed, ownPost, postTextSchema, repostCaptionSchema, resolveAudience, setCommentsOff, setPinned, updatePost } from "@/lib/community";
import { fromIstInput } from "@/lib/drip";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { deletePublicUrls } from "@/lib/r2";
import { readImage, uploadPublicImage } from "@/lib/storage";

const PATH = "/dashboard/community";

// Creates a post, or edits one when `id` is set.
//   formData: id, repostOfId (to repost that post; the caption may then be empty), body, publishAt ("YYYY-MM-DDTHH:mm" in IST, empty = now), keepImageIds (JSON array of
//   the images of an edited post to keep), channelId (a new post is written in that channel; empty = the main feed), image0..image3 (new files), audience ("all" or "courses") with
//   audienceCourseIds (JSON array of course ids) when it is "courses"
// A post can only be scheduled while it is new or still waiting; a post that is already live keeps its time.
export async function savePost(formData) {
  const { user, creator } = await requireModule("community", PATH);
  const id = String(formData.get("id") ?? "");
  const repostOfId = String(formData.get("repostOfId") ?? "");
  const fieldErrors = {};

  // A repost can have an empty caption and has no pictures of its own.
  const existing = id ? await ownPost(id, creator.id) : null;
  const isRepost = Boolean(repostOfId) || Boolean(existing?.isRepost);
  const body = (isRepost ? repostCaptionSchema : postTextSchema).safeParse(formData.get("body") ?? "");
  if (!body.success) fieldErrors.body = body.error.issues[0].message;

  const at = fromIstInput(formData.get("publishAt"));
  if (at.error) fieldErrors.publishAt = at.error;
  else if (at.value && at.value <= new Date()) fieldErrors.publishAt = "Choose a time in the future, or leave it empty to post now";

  // A new post can go into one of the creator's channels; the channel then decides who sees it. A post never moves.
  const channelId = id ? "" : String(formData.get("channelId") ?? "");
  if (channelId && !(await db.channel.findFirst({ where: { id: channelId, creatorId: creator.id }, select: { id: true } }))) {
    return { error: "This channel no longer exists." };
  }
  const inChannel = Boolean(channelId) || Boolean(existing?.channelId);

  // Who sees the post: everyone, or the chosen courses. A repost follows the post inside it instead, and a post in a
  // channel follows the channel.
  let audience;
  if (!isRepost && !inChannel) {
    let courseIds = [];
    try {
      const parsed = JSON.parse(String(formData.get("audienceCourseIds") ?? "[]"));
      if (Array.isArray(parsed)) courseIds = parsed;
    } catch {
      courseIds = [];
    }
    audience = await resolveAudience(creator.id, { all: formData.get("audience") !== "courses", courseIds });
    if (audience.error) fieldErrors.audience = audience.error;
  }

  let keepImageIds = [];
  try {
    const parsed = JSON.parse(String(formData.get("keepImageIds") ?? "[]"));
    if (Array.isArray(parsed)) keepImageIds = parsed.filter((v) => typeof v === "string");
  } catch {
    keepImageIds = [];
  }

  const images = [];
  for (let i = 0; i < (isRepost ? 0 : MAX_IMAGES); i++) {
    const image = await readImage(formData.get(`image${i}`));
    if (image.error) fieldErrors.images = image.error;
    else if (!image.empty) images.push(image);
  }
  if (keepImageIds.length + images.length > MAX_IMAGES) fieldErrors.images = `A post can have up to ${MAX_IMAGES} images.`;
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const gate = await rateLimit({ key: `post:${creator.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many posts. Try again in ${waitText(gate.retryAfter)}.` };

  let imageUrls = [];
  try {
    imageUrls = await Promise.all(images.map((img) => uploadPublicImage(user.id, img, "post")));
  } catch {
    return { error: "Could not upload the images. Please try again." };
  }

  if (!id) {
    if (repostOfId) {
      const made = await createRepost({ creatorId: creator.id, postId: repostOfId, body: body.data, publishAt: at.value ?? new Date() });
      if (!made.ok) return { error: made.error };
    } else {
      await createPost({ creatorId: creator.id, body: body.data, imageUrls, publishAt: at.value ?? new Date(), audience, channelId: channelId || null });
    }
  } else {
    if (!existing) {
      await deletePublicUrls(imageUrls);
      return { error: "This post no longer exists." };
    }
    // Only a post that is still waiting can be moved; empty means "post now".
    const stillScheduled = existing.publishAt > new Date();
    const res = await updatePost({
      postId: id,
      creatorId: creator.id,
      body: body.data,
      publishAt: stillScheduled ? (at.value ?? new Date()) : undefined,
      keepImageIds: isRepost ? [] : keepImageIds,
      newImageUrls: imageUrls,
      audience: inChannel ? undefined : audience,
    });
    if (!res.ok) {
      await deletePublicUrls(imageUrls);
      return res;
    }
    await deletePublicUrls(res.removedUrls);
  }
  revalidatePath(PATH, "layout");
  return { ok: true };
}

export async function pinPost(postId, pinned) {
  const { creator } = await requireModule("community", PATH);
  const res = await setPinned({ postId: String(postId ?? ""), creatorId: creator.id, pinned: Boolean(pinned) });
  if (res.ok) revalidatePath(PATH, "layout");
  return res;
}

export async function turnCommentsOff(postId, commentsOff) {
  const { creator } = await requireModule("community", PATH);
  const res = await setCommentsOff({ postId: String(postId ?? ""), creatorId: creator.id, commentsOff: Boolean(commentsOff) });
  if (res.ok) revalidatePath(PATH, "layout");
  return res;
}

export async function removePost(postId) {
  const { creator } = await requireModule("community", PATH);
  const res = await deletePost({ postId: String(postId ?? ""), creatorId: creator.id });
  if (res.ok) {
    await deletePublicUrls(res.removedUrls);
    revalidatePath(PATH, "layout");
    return { ok: true };
  }
  return res;
}

// "Load more" on the creator's feed, or on one channel when `channelId` is given.
export async function loadMoreCreatorPosts({ filter, skip, channelId } = {}) {
  const { user, creator } = await requireModule("community", PATH);
  const safe = ["all", "pinned", "scheduled"].includes(filter) ? filter : "all";
  const start = Math.max(0, Math.floor(Number(skip) || 0));
  if (channelId) {
    const page = await loadChannelFeed({ channelId: String(channelId), userId: user.id, filter: safe, skip: start });
    return page ? { ok: true, ...page } : { error: "This channel no longer exists." };
  }
  return { ok: true, ...(await loadFeed({ creatorId: creator.id, viewerId: user.id, mode: "creator", filter: safe, skip: start })) };
}
