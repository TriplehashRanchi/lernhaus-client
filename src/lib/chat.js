import { staffRole, teamMemberName, teamUserIds } from "@/lib/team";
import { db } from "@/lib/db";
import { studentDisplayName } from "@/lib/certificates";
import { channelAccessFilter, loadChannel } from "@/lib/channels";
import { isStudentOf } from "@/lib/community";
import { displayName } from "@/lib/lesson-attachments";
import { signedDownloadUrl } from "@/lib/r2";
import { BODY_MAX, PAGE, attachmentKind, checkChatFile, chatContentType } from "@/lib/chat-constants";
import { roomTopic, userTopic } from "@/lib/realtime";
import { notBlocked } from "@/lib/blocks";

// Chat: the live group chat of a channel, and private conversations between a creator and a student. Everything takes
// explicit user ids and checks access itself, so the server actions stay thin and the rules can be tested without a
// login. A "room" is { scope: "channel" | "dm", id }.
//   channel chat: the people who can see the channel (the creator, and the members); students may write unless the
//                 creator turned that off
//   direct chat:  the creator and that one student; the creator can pause it

export { BODY_MAX, CHAT_FILE_HINT, CHAT_MAX_BYTES, PAGE, checkChatFile } from "@/lib/chat-constants";

// ---------------------------------------------------------------- checking input

export function cleanBody(raw) {
  const text = String(raw ?? "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length > BODY_MAX) return { error: `A message can have up to ${BODY_MAX} characters.` };
  return { value: text };
}

// Where the files of a room are kept in the private bucket.
export const attachmentFolder = (scope, id) => `chat/${scope}/${id}`;

// ---------------------------------------------------------------- rooms and access

// What this person is in a room, or null when they may not open it:
//   { scope, id, role: "creator" | "student", canWrite, creator: { userId, name, avatarUrl }, creatorId, notify: [topics] }
export async function openRoom({ scope, id, userId }) {
  if (scope === "channel") {
    const found = await loadChannel({ channelId: id, userId });
    if (!found || !found.channel.messagesOn) return null;
    const { role, channel } = found;
    return {
      scope,
      id,
      role,
      canWrite: role === "creator" || channel.studentsCanWrite,
      creatorId: channel.creatorId,
      creator: { userId: channel.creatorUserId, name: channel.creatorName, avatarUrl: channel.creatorAvatarUrl, teamIds: await teamUserIds(channel.creatorId) },
      notify: [roomTopic(scope, id)],
    };
  }
  if (scope === "dm") {
    const c = await db.conversation.findUnique({ where: { id }, include: { creator: { select: { userId: true, displayName: true, avatarUrl: true } } } });
    if (!c) return null;
    const teamIds = await teamUserIds(c.creatorId);
    const creator = { userId: c.creator.userId, name: c.creator.displayName, avatarUrl: c.creator.avatarUrl, teamIds };
    const notify = [roomTopic(scope, id), userTopic(c.creator.userId), ...[...teamIds].map(userTopic), userTopic(c.studentId)];
    // The owner, or a team member with Community, answers for the school.
    if (c.creator.userId === userId || (await staffRole(userId, c.creatorId))) return { scope, id, role: "creator", canWrite: true, creatorId: c.creatorId, creator, notify, studentId: c.studentId };
    if (c.studentId === userId && (await isStudentOf(userId, c.creatorId))) {
      return { scope, id, role: "student", canWrite: true, creatorId: c.creatorId, creator, notify, studentId: c.studentId };
    }
  }
  return null;
}

const whereRoom = (scope, id) => (scope === "channel" ? { channelId: id } : { conversationId: id });
const include = { user: { select: { name: true, email: true, avatarUrl: true } } };

// Pictures, videos and audio open in the page; other files download under their own name.
const defaultSign = async (path, { name, inline }) => signedDownloadUrl(path, 60 * 60, inline ? undefined : name);

async function shape(m, { userId, creator, sign }) {
  const byCreator = m.userId === creator.userId;
  // A team member writes under their own name, with a "Team" tag, and counts as the school.
  const byTeam = !byCreator && Boolean(creator.teamIds?.has(m.userId));
  const deleted = Boolean(m.deletedAt);
  let attachment = null;
  if (m.attachmentPath && !deleted) {
    const kind = attachmentKind(m.attachmentMime);
    attachment = {
      name: m.attachmentName,
      size: m.attachmentSize,
      mime: m.attachmentMime,
      kind,
      isImage: kind === "image",
      url: await sign(m.attachmentPath, { name: m.attachmentName, inline: kind !== "file" }).catch(() => null),
    };
  }
  return {
    id: m.id,
    at: m.createdAt,
    mine: m.userId === userId,
    deleted,
    edited: Boolean(m.editedAt) && !deleted,
    pinned: Boolean(m.pinnedAt) && !deleted,
    body: deleted ? "" : m.body,
    sender: {
      id: m.userId,
      isCreator: byCreator || byTeam,
      isTeam: byTeam,
      name: byCreator ? creator.name : byTeam ? teamMemberName(m.user) : studentDisplayName(m.user),
      avatarUrl: byCreator ? creator.avatarUrl : m.user.avatarUrl,
    },
    attachment,
  };
}

// ---------------------------------------------------------------- reading

// A page of a room's messages, oldest first. By default the newest ones; "before" (a message id) gives the ones just
// above it, "after" the ones that came after it. Returns { messages, hasMore, room } or null.
export async function loadMessages({ scope, id, userId, before, after, take = PAGE, sign = defaultSign }) {
  const room = await openRoom({ scope, id, userId });
  if (!room) return null;
  const base = whereRoom(scope, id);
  // Messages by people this viewer blocked are left out (the mark lookups below still use the whole room).
  const shown = { ...base, ...(await notBlocked(userId)) };
  const mark = async (messageId) => (messageId ? (await db.chatMessage.findFirst({ where: { id: String(messageId), ...base }, select: { createdAt: true } }))?.createdAt : null);

  let rows;
  let hasMore = false;
  if (after) {
    const at = await mark(after);
    rows = await db.chatMessage.findMany({ where: { ...shown, ...(at ? { createdAt: { gt: at } } : {}) }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 100, include });
  } else {
    const at = await mark(before);
    const found = await db.chatMessage.findMany({ where: { ...shown, ...(at ? { createdAt: { lt: at } } : {}) }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: take + 1, include });
    hasMore = found.length > take;
    rows = found.slice(0, take).reverse();
  }
  const messages = await Promise.all(rows.map((m) => shape(m, { userId, creator: room.creator, sign })));
  // The latest pinned messages, for the bar at the top of the chat.
  const pinnedRows = await db.chatMessage.findMany({ where: { ...base, pinnedAt: { not: null }, deletedAt: null }, orderBy: { pinnedAt: "desc" }, take: 3, include });
  const pins = (await Promise.all(pinnedRows.map((m) => shape(m, { userId, creator: room.creator, sign: async () => null })))).map((m) => ({ id: m.id, at: m.at, name: m.sender.name, avatarUrl: m.sender.avatarUrl, isCreator: m.sender.isCreator, isTeam: m.sender.isTeam, text: (m.body || (m.attachment ? `Sent a file: ${m.attachment.name}` : "")).slice(0, 140) }));
  return { messages, pins, hasMore, room: { scope, id, role: room.role, canWrite: room.canWrite } };
}

// ---------------------------------------------------------------- writing

// "attachment" is { path, name, size, mime } of a file already uploaded (and checked) by the caller.
// Returns { ok, message, notify } or { error }. "notify" are the topics to signal.
export async function sendMessage({ scope, id, userId, body, attachment = null, sign = defaultSign }) {
  const room = await openRoom({ scope, id, userId });
  if (!room) return { error: "You cannot write here." };
  if (!room.canWrite) return { error: "Only the creator can write in this chat." };

  const text = cleanBody(body);
  if (text.error) return { error: text.error };
  let file = null;
  if (attachment) {
    const folder = attachmentFolder(scope, id);
    if (typeof attachment.path !== "string" || !attachment.path.startsWith(`${folder}/`) || attachment.path.includes("..")) return { error: "That upload does not belong to this chat." };
    const problem = checkChatFile({ name: attachment.name, size: attachment.size });
    if (problem) return { error: problem };
    file = { attachmentPath: attachment.path, attachmentName: displayName(attachment.name), attachmentSize: attachment.size, attachmentMime: chatContentType(attachment.name) };
  }
  if (!text.value && !file) return { error: "Write a message or attach a file." };

  const created = await db.chatMessage.create({ data: { ...whereRoom(scope, id), userId, body: text.value, ...(file ?? {}) }, include });
  if (scope === "dm") await db.conversation.update({ where: { id }, data: { lastMessageAt: created.createdAt } });
  return { ok: true, message: await shape(created, { userId, creator: room.creator, sign }), notify: room.notify };
}

// The sender changes the text of their own message (never someone else's, not even the creator's). A picture or file
// stays. Returns { ok, message, notify } or { error }.
export async function editMessage({ messageId, userId, body, sign = defaultSign }) {
  const m = await db.chatMessage.findUnique({ where: { id: messageId }, include });
  if (!m) return { error: "This message no longer exists." };
  if (m.userId !== userId) return { error: "You can only edit your own messages." };
  if (m.deletedAt) return { error: "This message was deleted." };
  const scope = m.channelId ? "channel" : "dm";
  const room = await openRoom({ scope, id: m.channelId ?? m.conversationId, userId });
  if (!room || !room.canWrite) return { error: "You cannot edit here." };
  const text = cleanBody(body);
  if (text.error) return { error: text.error };
  if (!text.value && !m.attachmentPath) return { error: "A message cannot be empty." };
  if (text.value === m.body) return { ok: true, message: await shape(m, { userId, creator: room.creator, sign }), notify: [] };
  const updated = await db.chatMessage.update({ where: { id: messageId }, data: { body: text.value, editedAt: new Date() }, include });
  return { ok: true, message: await shape(updated, { userId, creator: room.creator, sign }), notify: room.notify };
}

// The creator pins (or unpins) a message of their chat. Returns { ok, notify } or { error }.
export async function pinMessage({ messageId, userId, pinned }) {
  const m = await db.chatMessage.findUnique({ where: { id: messageId }, select: { id: true, channelId: true, conversationId: true, deletedAt: true } });
  if (!m) return { error: "This message no longer exists." };
  const room = await openRoom({ scope: m.channelId ? "channel" : "dm", id: m.channelId ?? m.conversationId, userId });
  if (!room || room.role !== "creator") return { error: "Only the creator can pin messages." };
  if (m.deletedAt) return { error: "This message was deleted." };
  await db.chatMessage.update({ where: { id: messageId }, data: { pinnedAt: pinned ? new Date() : null } });
  return { ok: true, notify: room.notify };
}

// The sender deletes their own message; the creator deletes any message of their chats. The text and the file go,
// the row stays so the chat does not jump. Returns { ok, removedPath, notify } or { error }.
export async function deleteMessage({ messageId, userId }) {
  const m = await db.chatMessage.findUnique({
    where: { id: messageId },
    include: { channel: { select: { id: true, creatorId: true } }, conversation: { select: { id: true, studentId: true, creatorId: true, creator: { select: { userId: true } } } } },
  });
  if (!m) return { error: "This message no longer exists." };
  const creatorId = m.channel?.creatorId ?? m.conversation?.creatorId;
  if (m.userId !== userId && !(await staffRole(userId, creatorId))) return { error: "You cannot delete this message." };
  if (!m.deletedAt) {
    await db.chatMessage.update({ where: { id: messageId }, data: { deletedAt: new Date(), pinnedAt: null, body: "", attachmentPath: null, attachmentName: null, attachmentSize: null, attachmentMime: null } });
  }
  const team = m.conversation ? [...(await teamUserIds(creatorId))].map(userTopic) : [];
  const notify = m.channel ? [roomTopic("channel", m.channel.id)] : [roomTopic("dm", m.conversation.id), userTopic(m.conversation.creator.userId), ...team, userTopic(m.conversation.studentId)];
  return { ok: true, removedPath: m.attachmentPath, notify };
}

// ---------------------------------------------------------------- unread

// Marks everything in the room as read, as of now.
export async function markRead({ scope, id, userId }) {
  const room = await openRoom({ scope, id, userId });
  if (!room) return { error: "You cannot open this chat." };
  const now = new Date();
  if (scope === "channel") {
    await db.channelRead.upsert({ where: { channelId_userId: { channelId: id, userId } }, create: { channelId: id, userId, lastReadAt: now }, update: { lastReadAt: now } });
  } else {
    await db.conversationRead.upsert({ where: { conversationId_userId: { conversationId: id, userId } }, create: { conversationId: id, userId, lastReadAt: now }, update: { lastReadAt: now } });
  }
  return { ok: true };
}

// How many messages from other people have come in since this person last read each chat.
//   returns { channels: { [channelId]: n }, conversations: { [conversationId]: n } }
export async function unreadCounts({ userId, channelIds = [], conversationIds = [] }) {
  const [channelReads, conversationReads] = await Promise.all([
    channelIds.length ? db.channelRead.findMany({ where: { userId, channelId: { in: channelIds } }, select: { channelId: true, lastReadAt: true } }) : [],
    conversationIds.length ? db.conversationRead.findMany({ where: { userId, conversationId: { in: conversationIds } }, select: { conversationId: true, lastReadAt: true } }) : [],
  ]);
  const channelRead = new Map(channelReads.map((r) => [r.channelId, r.lastReadAt]));
  const conversationRead = new Map(conversationReads.map((r) => [r.conversationId, r.lastReadAt]));
  const count = (where, since) => db.chatMessage.count({ where: { ...where, userId: { not: userId }, deletedAt: null, ...(since ? { createdAt: { gt: since } } : {}) } });
  const [channels, conversations] = await Promise.all([
    Promise.all(channelIds.map(async (id) => [id, await count({ channelId: id }, channelRead.get(id))])),
    Promise.all(conversationIds.map(async (id) => [id, await count({ conversationId: id }, conversationRead.get(id))])),
  ]);
  return { channels: Object.fromEntries(channels.filter(([, n]) => n > 0)), conversations: Object.fromEntries(conversations.filter(([, n]) => n > 0)) };
}

// What the community menu needs: the unread number of each chat-enabled channel, and of all direct conversations.
export async function loadChatSummary({ userId, channelIds }) {
  const conversations = await db.conversation.findMany({ where: { OR: [{ studentId: userId }, { creator: { userId } }, { creator: { team: { some: { userId } } } }] }, select: { id: true }, take: 500 });
  const counts = await unreadCounts({ userId, channelIds, conversationIds: conversations.map((c) => c.id) });
  return { channels: counts.channels, dm: Object.values(counts.conversations).reduce((a, b) => a + b, 0) };
}

// ---------------------------------------------------------------- direct conversations

// Opens (or starts) the conversation between a creator and one of their students. Either side can ask. Returns
// { ok, id } or { error }.
export async function startConversation({ creatorId, studentId, byUserId }) {
  const creator = await db.creator.findUnique({ where: { id: creatorId }, select: { id: true, userId: true } });
  if (!creator) return { error: "This creator no longer exists." };
  if (byUserId !== studentId && !(await staffRole(byUserId, creatorId))) return { error: "You cannot start this conversation." };
  if (!(await isStudentOf(studentId, creatorId))) return { error: byUserId === studentId ? "You can message a creator once you have bought from them." : "This person is not one of your students." };
  const found = await db.conversation.upsert({ where: { creatorId_studentId: { creatorId, studentId } }, create: { creatorId, studentId }, update: {}, select: { id: true } });
  return { ok: true, id: found.id };
}

async function lastOf(conversationId, userId) {
  const m = await db.chatMessage.findFirst({
    where: { conversationId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { body: true, deletedAt: true, attachmentName: true, createdAt: true, userId: true },
  });
  if (!m) return null;
  return { text: m.deletedAt ? "Message deleted" : m.body || (m.attachmentName ? `Sent a file: ${m.attachmentName}` : ""), at: m.createdAt, mine: m.userId === userId };
}

// The channel chats a person can open, for the inbox: the creator's chat channels (hidden ones too), or the chat channels a
// student is in. Most recent first, with the last message and the unread count.
export async function listChannelChats({ userId, creatorId }) {
  const where = creatorId
    ? { creatorId, messagesOn: true }
    : { messagesOn: true, ...channelAccessFilter(userId), creator: { courses: { some: { enrollments: { some: { userId } } } } } };
  const channels = await db.channel.findMany({
    where,
    select: { id: true, name: true, emoji: true, imageUrl: true, visibility: true, group: { select: { name: true } }, creator: { select: { userId: true, displayName: true } } },
    take: 100,
  });
  const [counts, lasts] = await Promise.all([
    unreadCounts({ userId, channelIds: channels.map((c) => c.id) }),
    Promise.all(
      channels.map((c) =>
        db.chatMessage.findFirst({
          where: { channelId: c.id },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { body: true, deletedAt: true, attachmentName: true, createdAt: true, userId: true, user: { select: { name: true, email: true } } },
        })
      )
    ),
  ]);
  const items = channels.map((c, i) => {
    const m = lasts[i];
    const who = !m ? "" : m.userId === userId ? "You: " : `${m.userId === c.creator.userId ? c.creator.displayName : studentDisplayName(m.user).split(" ")[0]}: `;
    const text = !m ? "" : m.deletedAt ? "Message deleted" : m.body || (m.attachmentName ? `Sent a file: ${m.attachmentName}` : "");
    return {
      id: c.id,
      kind: "channel",
      hidden: c.visibility === "HIDDEN",
      groupName: c.group?.name ?? null,
      person: { name: c.name, avatarUrl: c.imageUrl, emoji: c.emoji },
      last: m ? { text: who + text, at: m.createdAt, mine: false } : null,
      unread: counts.channels[c.id] ?? 0,
    };
  });
  return items.sort((a, b) => (b.last ? new Date(b.last.at) : 0) - (a.last ? new Date(a.last.at) : 0));
}

// The creator's inbox: every conversation, most recent first, with the last message and the unread count.
export async function listInboxForCreator({ creatorId, userId }) {
  const rows = await db.conversation.findMany({
    where: { creatorId },
    orderBy: { lastMessageAt: "desc" },
    take: 200,
    include: { student: { select: { id: true, name: true, email: true, avatarUrl: true } } },
  });
  const [counts, lasts] = await Promise.all([unreadCounts({ userId, conversationIds: rows.map((r) => r.id) }), Promise.all(rows.map((r) => lastOf(r.id, userId)))]);
  return rows.map((r, i) => ({
    id: r.id,
    person: { id: r.student.id, name: studentDisplayName(r.student), avatarUrl: r.student.avatarUrl },
    last: lasts[i],
    unread: counts.conversations[r.id] ?? 0,
  }));
}

// A student's inbox: one entry for every creator they learn from (with the conversation when it exists).
export async function listInboxForStudent({ userId }) {
  const creators = await db.creator.findMany({
    where: { courses: { some: { enrollments: { some: { userId } } } } },
    select: { id: true, displayName: true, avatarUrl: true, conversations: { where: { studentId: userId }, select: { id: true } } },
    orderBy: { displayName: "asc" },
  });
  const ids = creators.flatMap((c) => c.conversations.map((x) => x.id));
  const [counts, lasts] = await Promise.all([unreadCounts({ userId, conversationIds: ids }), Promise.all(ids.map((id) => lastOf(id, userId)))]);
  const lastById = new Map(ids.map((id, i) => [id, lasts[i]]));
  return creators.map((c) => {
    const conversation = c.conversations[0] ?? null;
    return {
      id: conversation?.id ?? null,
      creatorId: c.id,
      person: { id: c.id, name: c.displayName, avatarUrl: c.avatarUrl },
      last: conversation ? lastById.get(conversation.id) : null,
      unread: conversation ? (counts.conversations[conversation.id] ?? 0) : 0,
    };
  });
}
