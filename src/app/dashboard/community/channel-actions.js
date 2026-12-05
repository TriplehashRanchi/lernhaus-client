"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  cleanChannelFields,
  cleanLink,
  cleanName,
  createChannel,
  createGroup,
  createLink,
  deleteChannel,
  deleteGroup,
  deleteLink,
  renameGroup,
  reorderChannels,
  reorderGroups,
  resolveChannelAudience,
  setChannelVisibility,
  updateChannel,
} from "@/lib/channels";
import { deletePrivate, deletePublicUrls } from "@/lib/r2";
import { readImage, uploadPublicImage } from "@/lib/storage";

const PATH = "/dashboard/community";
const done = (res) => {
  if (res?.ok) revalidatePath(PATH, "layout");
  return res;
};

// Groups, channels and links of the community menu. Each action works out the creator from the session, and the
// rules in lib/channels.js check that everything it touches is theirs.

export async function addGroup(name) {
  const { creator } = await requireModule("community", PATH);
  const clean = cleanName(name, "name");
  if (clean.error) return { error: clean.error, fieldErrors: { name: clean.error } };
  return done(await createGroup({ creatorId: creator.id, name: clean.value }));
}

export async function editGroup(groupId, name) {
  const { creator } = await requireModule("community", PATH);
  const clean = cleanName(name, "name");
  if (clean.error) return { error: clean.error, fieldErrors: { name: clean.error } };
  return done(await renameGroup({ creatorId: creator.id, groupId: String(groupId ?? ""), name: clean.value }));
}

export async function removeGroup(groupId) {
  const { creator } = await requireModule("community", PATH);
  return done(await deleteGroup({ creatorId: creator.id, groupId: String(groupId ?? "") }));
}

// Creates a channel, or edits one when `id` is set.
//   formData: id, name, emoji, groupId, visibility, audience ("all" or "courses") with courseIds (JSON array) when it is
//   "courses", image (a new picture), removeImage ("1" to take the picture away)
export async function saveChannel(formData) {
  const { user, creator } = await requireModule("community", PATH);
  const text = (key) => String(formData.get(key) ?? "");

  const fields = cleanChannelFields({ name: text("name"), emoji: text("emoji"), visibility: text("visibility"), feedOn: text("feedOn") !== "0", messagesOn: text("messagesOn") === "1", studentsCanWrite: text("studentsCanWrite") !== "0" });
  if (fields.error) return { error: fields.error, fieldErrors: { name: fields.error } };

  let courseIds = [];
  try {
    const parsed = JSON.parse(text("courseIds") || "[]");
    if (Array.isArray(parsed)) courseIds = parsed;
  } catch {
    courseIds = [];
  }
  const audience = await resolveChannelAudience(creator.id, { all: text("audience") !== "courses", courseIds, userIds: [] });
  if (audience.error) return { error: audience.error, fieldErrors: { audience: audience.error } };

  // A channel always lives under one of the creator's groups.
  const groupId = text("groupId");
  if (!groupId || !(await db.channelGroup.findFirst({ where: { id: groupId, creatorId: creator.id }, select: { id: true } }))) {
    return { error: "Choose a group for the channel.", fieldErrors: { group: "Choose a group for the channel." } };
  }

  const image = await readImage(formData.get("image"));
  if (image.error) return { error: image.error, fieldErrors: { image: image.error } };
  let imageUrl; // left out = keep the picture
  try {
    if (!image.empty) imageUrl = await uploadPublicImage(user.id, image, "channel");
    else if (text("removeImage") === "1") imageUrl = null;
  } catch (e) {
    console.error("channel picture upload failed", e);
    return { error: "Could not upload the picture. Please try again.", fieldErrors: { image: "Upload failed" } };
  }

  const id = text("id");
  if (id) {
    const res = await updateChannel({ creatorId: creator.id, channelId: id, groupId, fields: fields.value, audience, imageUrl });
    if (!res.ok) {
      if (typeof imageUrl === "string") await deletePublicUrls([imageUrl]);
      return res;
    }
    if (res.replacedUrl) await deletePublicUrls([res.replacedUrl]);
    return done({ ok: true });
  }
  const res = await createChannel({ creatorId: creator.id, groupId, fields: fields.value, audience, imageUrl: typeof imageUrl === "string" ? imageUrl : null });
  if (!res.ok && typeof imageUrl === "string") await deletePublicUrls([imageUrl]);
  return done(res);
}

export async function changeChannelVisibility(channelId, visibility) {
  const { creator } = await requireModule("community", PATH);
  return done(await setChannelVisibility({ creatorId: creator.id, channelId: String(channelId ?? ""), visibility }));
}

export async function removeChannel(channelId) {
  const { creator } = await requireModule("community", PATH);
  const res = await deleteChannel({ creatorId: creator.id, channelId: String(channelId ?? "") });
  if (res.ok) {
    await deletePublicUrls(res.removedUrls);
    await deletePrivate(res.removedPrivatePaths);
  }
  return done(res.ok ? { ok: true } : res);
}

export async function addLink({ title, url } = {}) {
  const { creator } = await requireModule("community", PATH);
  const clean = cleanLink({ title, url });
  if (clean.error) return { error: clean.error, fieldErrors: { link: clean.error } };
  return done(await createLink({ creatorId: creator.id, ...clean.value }));
}

export async function removeLink(linkId) {
  const { creator } = await requireModule("community", PATH);
  return done(await deleteLink({ creatorId: creator.id, linkId: String(linkId ?? "") }));
}

export async function saveGroupOrder(ids) {
  const { creator } = await requireModule("community", PATH);
  return done(await reorderGroups({ creatorId: creator.id, ids: Array.isArray(ids) ? ids.map(String) : null }));
}

export async function saveChannelOrder(groupId, ids) {
  const { creator } = await requireModule("community", PATH);
  return done(await reorderChannels({ creatorId: creator.id, groupId: String(groupId ?? ""), ids: Array.isArray(ids) ? ids.map(String) : null }));
}
