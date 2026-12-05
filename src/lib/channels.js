import { staffRole } from "@/lib/team";
import { db } from "@/lib/db";
import { studentDisplayName } from "@/lib/certificates";

// Channels: separate feeds inside a creator's community, gathered under group headings, plus links shown in the
// same menu. A channel is HIDDEN (only the creator sees it) until the creator makes it VISIBLE, and then it is
// for its members: every student, or the students of chosen courses, or chosen students. Everything here takes
// explicit ids and checks ownership and access itself, so the server actions stay thin and the rules can be
// tested without a login.

export { EMOJIS, LINK_TITLE_MAX, MAX_CHANNELS, MAX_GROUPS, MAX_LINKS, MAX_MEMBERS, NAME_MAX } from "@/lib/channel-constants";
import { EMOJIS, LINK_TITLE_MAX, MAX_CHANNELS, MAX_GROUPS, MAX_LINKS, MAX_MEMBERS, NAME_MAX } from "@/lib/channel-constants";

// ---------------------------------------------------------------- who may see a channel

// The condition a student has to meet to be in a channel (use it in a query's `where`). The creator is not held to
// it. The caller still has to make sure the student belongs to the channel's creator.
export function channelAccessFilter(userId) {
  return {
    visibility: "VISIBLE",
    OR: [
      { audienceAll: true },
      { courses: { some: { course: { enrollments: { some: { userId } } } } } },
      { members: { some: { userId } } },
    ],
  };
}

// ---------------------------------------------------------------- checking input

// Name, picture, visibility and features as typed. A channel has a feed, a chat, or both. Returns { value } or { error }.
export function cleanChannelFields({ name, emoji, visibility, feedOn = true, messagesOn = false, studentsCanWrite = true }) {
  const title = String(name ?? "").trim();
  if (!title) return { error: "Give the channel a name." };
  if (title.length > NAME_MAX) return { error: `Use ${NAME_MAX} characters or fewer.` };
  const picture = EMOJIS.includes(emoji) ? emoji : "";
  if (!feedOn && !messagesOn) return { error: "Turn on the feed, the chat, or both." };
  return { value: { name: title, emoji: picture, visibility: visibility === "VISIBLE" ? "VISIBLE" : "HIDDEN", feedOn: Boolean(feedOn), messagesOn: Boolean(messagesOn), studentsCanWrite: Boolean(studentsCanWrite) } };
}

export function cleanName(raw, what = "name") {
  const title = String(raw ?? "").trim();
  if (!title) return { error: `Give it a ${what}.` };
  if (title.length > NAME_MAX) return { error: `Use ${NAME_MAX} characters or fewer.` };
  return { value: title };
}

// A link people can open: https only.
export function cleanLink({ title, url }) {
  const label = String(title ?? "").trim();
  if (!label) return { error: "Give the link a title." };
  if (label.length > LINK_TITLE_MAX) return { error: `Use ${LINK_TITLE_MAX} characters or fewer for the title.` };
  let address;
  try {
    address = new URL(/^https?:\/\//i.test(String(url ?? "").trim()) ? String(url).trim() : `https://${String(url ?? "").trim()}`);
  } catch {
    return { error: "This does not look like a valid link." };
  }
  if (!["http:", "https:"].includes(address.protocol) || !address.hostname.includes(".")) return { error: "This does not look like a valid link." };
  address.protocol = "https:";
  return { value: { title: label, url: address.toString() } };
}

// Checks the members the creator chose: { all: true } or { all: false, courseIds, userIds }. Only the creator's own
// courses and their own students count, and "chosen" needs at least one of them.
// Returns { all, courseIds, userIds } or { error }.
export async function resolveChannelAudience(creatorId, audience) {
  if (!audience || audience.all !== false) return { all: true, courseIds: [], userIds: [] };
  const wantedCourses = [...new Set((audience.courseIds ?? []).filter((v) => typeof v === "string"))];
  const wantedUsers = [...new Set((audience.userIds ?? []).filter((v) => typeof v === "string"))].slice(0, MAX_MEMBERS);
  const courses = wantedCourses.length ? await db.course.findMany({ where: { creatorId, id: { in: wantedCourses } }, select: { id: true } }) : [];
  const users = wantedUsers.length
    ? await db.user.findMany({ where: { id: { in: wantedUsers }, enrollments: { some: { course: { creatorId } } } }, select: { id: true } })
    : [];
  if (courses.length === 0 && users.length === 0) return { error: "Choose at least one course, or make the channel for every student." };
  return { all: false, courseIds: courses.map((c) => c.id), userIds: users.map((u) => u.id) };
}

const audienceData = (a) => ({
  audienceAll: a.all,
  courses: { create: a.courseIds.map((courseId) => ({ courseId })) },
  members: { create: a.userIds.map((userId) => ({ userId })) },
});

// ---------------------------------------------------------------- reading

const channelSelect = { id: true, name: true, emoji: true, imageUrl: true, visibility: true, groupId: true, position: true, feedOn: true, messagesOn: true };

function arrange(groups, channels, links, { hideEmpty }) {
  const byGroup = new Map(groups.map((g) => [g.id, []]));
  const ungrouped = [];
  for (const c of channels) (c.groupId && byGroup.has(c.groupId) ? byGroup.get(c.groupId) : ungrouped).push(c);
  const shown = groups.map((g) => ({ id: g.id, name: g.name, channels: byGroup.get(g.id) })).filter((g) => !hideEmpty || g.channels.length > 0);
  return { groups: shown, ungrouped, links: links.map((l) => ({ id: l.id, title: l.title, url: l.url })) };
}

const byPosition = [{ position: "asc" }, { createdAt: "asc" }];

// The whole menu for the creator: every group, channel (hidden ones too) and link.
export async function loadMenuForCreator(creatorId) {
  const [groups, channels, links] = await Promise.all([
    db.channelGroup.findMany({ where: { creatorId }, orderBy: [{ position: "asc" }], select: { id: true, name: true } }),
    db.channel.findMany({ where: { creatorId }, orderBy: byPosition, select: channelSelect }),
    db.communityLink.findMany({ where: { creatorId }, orderBy: [{ position: "asc" }], select: { id: true, title: true, url: true } }),
  ]);
  return arrange(groups, channels, links, { hideEmpty: false });
}

// The menu for a student, one block per creator they learn from: only the channels they are in (and that are
// visible), only groups that still have a channel for them.
export async function loadMenusForStudent(userId) {
  const creators = await db.creator.findMany({
    where: { courses: { some: { enrollments: { some: { userId } } } } },
    select: { id: true, displayName: true },
    orderBy: { displayName: "asc" },
  });
  const menus = [];
  for (const creator of creators) {
    const [groups, channels, links] = await Promise.all([
      db.channelGroup.findMany({ where: { creatorId: creator.id }, orderBy: [{ position: "asc" }], select: { id: true, name: true } }),
      db.channel.findMany({ where: { creatorId: creator.id, ...channelAccessFilter(userId) }, orderBy: byPosition, select: channelSelect }),
      db.communityLink.findMany({ where: { creatorId: creator.id }, orderBy: [{ position: "asc" }], select: { id: true, title: true, url: true } }),
    ]);
    const menu = arrange(groups, channels, links, { hideEmpty: true });
    menus.push({ creator: { id: creator.id, name: creator.displayName }, ...menu });
  }
  return menus;
}

// One channel for its page, with what the creator needs to edit it. Returns { role, channel } or null when this
// person may not open it.
export async function loadChannel({ channelId, userId }) {
  const channel = await db.channel.findUnique({
    where: { id: channelId },
    include: { courses: { select: { courseId: true } }, members: { select: { userId: true } }, creator: { select: { userId: true, displayName: true, avatarUrl: true } } },
  });
  if (!channel) return null;
  const shape = (role) => ({
    role,
    channel: {
      id: channel.id,
      name: channel.name,
      emoji: channel.emoji,
      imageUrl: channel.imageUrl,
      visibility: channel.visibility,
      groupId: channel.groupId,
      creatorId: channel.creatorId,
      creatorName: channel.creator.displayName,
      creatorUserId: channel.creator.userId,
      creatorAvatarUrl: channel.creator.avatarUrl,
      feedOn: channel.feedOn,
      messagesOn: channel.messagesOn,
      studentsCanWrite: channel.studentsCanWrite,
      // Who else is in the channel is the creator's business: a student is never sent the list.
      audience: role === "creator" ? { all: channel.audienceAll, courseIds: channel.courses.map((c) => c.courseId), userIds: channel.members.map((m) => m.userId) } : null,
    },
  });
  // The owner and team members with Community manage the channel the same way.
  if (channel.creator.userId === userId || (await staffRole(userId, channel.creatorId))) return shape("creator");
  const allowed = await db.channel.count({ where: { id: channelId, ...channelAccessFilter(userId), creator: { courses: { some: { enrollments: { some: { userId } } } } } } });
  return allowed ? shape("student") : null;
}

// The creator's students, for choosing members: [{ id, label }]. At most MAX_MEMBERS * 2, alphabetical.
export async function loadStudentsForPicker(creatorId) {
  const rows = await db.user.findMany({
    where: { enrollments: { some: { course: { creatorId } } } },
    select: { id: true, name: true, email: true },
    take: MAX_MEMBERS * 2,
  });
  return rows.map((u) => ({ id: u.id, label: studentDisplayName(u) })).sort((a, b) => a.label.localeCompare(b.label));
}

// ---------------------------------------------------------------- the creator's changes

const nextPosition = async (model, where) => ((await model.aggregate({ where, _max: { position: true } }))._max.position ?? -1) + 1;

export async function createGroup({ creatorId, name }) {
  if ((await db.channelGroup.count({ where: { creatorId } })) >= MAX_GROUPS) return { error: `You can have up to ${MAX_GROUPS} groups.` };
  const group = await db.channelGroup.create({ data: { creatorId, name, position: await nextPosition(db.channelGroup, { creatorId }) } });
  return { ok: true, id: group.id };
}

export async function renameGroup({ creatorId, groupId, name }) {
  const done = await db.channelGroup.updateMany({ where: { id: groupId, creatorId }, data: { name } });
  return done.count ? { ok: true } : { error: "This group no longer exists." };
}

// The channels in it stay, without a group.
export async function deleteGroup({ creatorId, groupId }) {
  const done = await db.channelGroup.deleteMany({ where: { id: groupId, creatorId } });
  return done.count ? { ok: true } : { error: "This group no longer exists." };
}

// `fields` is what cleanChannelFields returned, `audience` what resolveChannelAudience returned, `imageUrl` an
// uploaded picture (public address) or none. A group that is not the creator's own is ignored (the channel then has
// no group).
export async function createChannel({ creatorId, groupId, fields, audience, imageUrl = null }) {
  if ((await db.channel.count({ where: { creatorId } })) >= MAX_CHANNELS) return { error: `You can have up to ${MAX_CHANNELS} channels.` };
  const group = groupId ? await db.channelGroup.findFirst({ where: { id: groupId, creatorId }, select: { id: true } }) : null;
  const channel = await db.channel.create({
    data: { creatorId, groupId: group?.id ?? null, position: await nextPosition(db.channel, { creatorId, groupId: group?.id ?? null }), imageUrl, ...fields, ...audienceData(audience) },
  });
  return { ok: true, id: channel.id };
}

// `imageUrl`: leave out to keep the picture, null to remove it, or a new address. Returns the address of the picture
// that was replaced or removed, so the caller can delete the file.
export async function updateChannel({ creatorId, channelId, groupId, fields, audience, imageUrl }) {
  const own = await db.channel.findFirst({ where: { id: channelId, creatorId }, select: { id: true, groupId: true, imageUrl: true } });
  if (!own) return { error: "This channel no longer exists." };
  const group = groupId ? await db.channelGroup.findFirst({ where: { id: groupId, creatorId }, select: { id: true } }) : null;
  const newGroupId = group?.id ?? null;
  await db.$transaction([
    db.channelCourse.deleteMany({ where: { channelId } }),
    db.channelMember.deleteMany({ where: { channelId } }),
    db.channelCourse.createMany({ data: audience.courseIds.map((courseId) => ({ channelId, courseId })) }),
    db.channelMember.createMany({ data: audience.userIds.map((userId) => ({ channelId, userId })) }),
    db.channel.update({
      where: { id: channelId },
      data: { ...fields, audienceAll: audience.all, groupId: newGroupId, ...(imageUrl !== undefined ? { imageUrl } : {}), ...(newGroupId !== own.groupId ? { position: 9999 } : {}) },
    }),
  ]);
  return { ok: true, replacedUrl: imageUrl !== undefined && own.imageUrl && own.imageUrl !== imageUrl ? own.imageUrl : null };
}

export async function setChannelVisibility({ creatorId, channelId, visibility }) {
  const done = await db.channel.updateMany({ where: { id: channelId, creatorId }, data: { visibility: visibility === "VISIBLE" ? "VISIBLE" : "HIDDEN" } });
  return done.count ? { ok: true } : { error: "This channel no longer exists." };
}

// Deletes the channel with its posts (and their comments, likes and views). Returns the image addresses of the
// posts so the caller can remove the files.
export async function deleteChannel({ creatorId, channelId }) {
  const channel = await db.channel.findFirst({ where: { id: channelId, creatorId }, select: { id: true, imageUrl: true, posts: { select: { images: { select: { url: true } } } }, messages: { where: { attachmentPath: { not: null } }, select: { attachmentPath: true } } } });
  if (!channel) return { error: "This channel no longer exists." };
  await db.channel.delete({ where: { id: channelId } });
  return {
    ok: true,
    removedUrls: [...(channel.imageUrl ? [channel.imageUrl] : []), ...channel.posts.flatMap((p) => p.images.map((i) => i.url))],
    // Files sent in the chat live in the private bucket.
    removedPrivatePaths: channel.messages.map((m) => m.attachmentPath),
  };
}

export async function createLink({ creatorId, title, url }) {
  if ((await db.communityLink.count({ where: { creatorId } })) >= MAX_LINKS) return { error: `You can have up to ${MAX_LINKS} links.` };
  await db.communityLink.create({ data: { creatorId, title, url, position: await nextPosition(db.communityLink, { creatorId }) } });
  return { ok: true };
}

export async function deleteLink({ creatorId, linkId }) {
  const done = await db.communityLink.deleteMany({ where: { id: linkId, creatorId } });
  return done.count ? { ok: true } : { error: "This link no longer exists." };
}

// The two lists hold the same ids, each exactly once.
const sameIds = (sent, stored) => sent.length === stored.length && new Set(sent).size === sent.length && sent.every((id) => stored.includes(id));
const CHANGED = "The menu has changed. Refresh the page and try again.";

// Saves the order of the groups after dragging. `ids` must be every group the creator has.
export async function reorderGroups({ creatorId, ids }) {
  const stored = await db.channelGroup.findMany({ where: { creatorId }, select: { id: true } });
  if (!Array.isArray(ids) || !sameIds(ids, stored.map((g) => g.id))) return { error: CHANGED };
  await db.$transaction(ids.map((id, position) => db.channelGroup.update({ where: { id }, data: { position } })));
  return { ok: true };
}

// Saves the order of the channels of one group (or of those without a group) after dragging.
export async function reorderChannels({ creatorId, groupId, ids }) {
  const stored = await db.channel.findMany({ where: { creatorId, groupId: groupId || null }, select: { id: true } });
  if (!Array.isArray(ids) || !sameIds(ids, stored.map((c) => c.id))) return { error: CHANGED };
  await db.$transaction(ids.map((id, position) => db.channel.update({ where: { id }, data: { position } })));
  return { ok: true };
}

// ---------------------------------------------------------------- members

// Who is in a channel: every student of the creator, or the students of the chosen courses and the chosen students.
function memberWhere(channel, query) {
  const own = { enrollments: { some: { course: { creatorId: channel.creatorId } } } };
  const audience = channel.audienceAll
    ? {}
    : { OR: [{ enrollments: { some: { courseId: { in: channel.courses.map((c) => c.courseId) } } } }, { channelMemberships: { some: { channelId: channel.id } } }] };
  const search = query.trim() ? { OR: [{ name: { contains: query.trim(), mode: "insensitive" } }, { email: { contains: query.trim(), mode: "insensitive" } }] } : {};
  return { AND: [own, audience, search] };
}

// How many people are in a channel (the creator and the members), for anyone who can open it. Returns a number or null.
export async function countChannelMembers({ channelId, userId }) {
  const found = await loadChannel({ channelId, userId });
  if (!found) return null;
  const channel = await db.channel.findUnique({ where: { id: channelId }, select: { id: true, creatorId: true, audienceAll: true, courses: { select: { courseId: true } } } });
  return 1 + (await db.user.count({ where: memberWhere(channel, "") }));
}

// A page of a channel's members for its creator (nobody else sees who is in it): { members: [{ id, name, avatarUrl }],
// hasMore, total }, alphabetical, filtered by a search. Emails are searched but never sent. Returns null for anyone but
// the creator.
export async function listChannelMembers({ channelId, userId, query = "", skip = 0, take = 40 }) {
  const found = await loadChannel({ channelId, userId });
  if (!found || found.role !== "creator") return null;
  const channel = await db.channel.findUnique({ where: { id: channelId }, select: { id: true, creatorId: true, audienceAll: true, courses: { select: { courseId: true } } } });
  const where = memberWhere(channel, String(query ?? ""));
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, orderBy: [{ name: "asc" }, { email: "asc" }], skip: Math.max(0, skip), take: take + 1, select: { id: true, name: true, email: true, avatarUrl: true } }),
    db.user.count({ where }),
  ]);
  return { members: rows.slice(0, take).map((u) => ({ id: u.id, name: studentDisplayName(u), avatarUrl: u.avatarUrl })), hasMore: rows.length > take, total };
}
