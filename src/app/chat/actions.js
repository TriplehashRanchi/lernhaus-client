"use server";

import { randomUUID } from "node:crypto";
import { mySchool, requireUser } from "@/lib/auth";
import { hasModule } from "@/lib/team";
import { db } from "@/lib/db";
import { attachmentFolder, checkChatFile, deleteMessage, editMessage, loadMessages, markRead, openRoom, pinMessage, sendMessage, startConversation } from "@/lib/chat";
import { chatContentType } from "@/lib/chat-constants";
import { safeFileName } from "@/lib/lesson-files";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { deletePrivate, headPrivate, signedUploadUrl } from "@/lib/r2";
import { notifyRealtime } from "@/lib/realtime";

// Chat actions, used by creators and students alike. Each one works out who is asking from the session, and the rules
// in lib/chat.js decide what they may do, so nothing here trusts the browser about who is allowed.

const PATH = "/learn/community";
const scopeOf = (value) => (value === "dm" ? "dm" : "channel");

// Step 1 of sending a file: a one-file upload address. The browser then uploads straight to storage (the file never
// passes through us) and sends the message with the file's name and path.
export async function createChatUpload(scope, id, { name, size } = {}) {
  const user = await requireUser(PATH);
  const room = await openRoom({ scope: scopeOf(scope), id: String(id ?? ""), userId: user.id });
  if (!room || !room.canWrite) return { error: "You cannot write here." };
  const problem = checkChatFile({ name: String(name ?? ""), size: Number(size) });
  if (problem) return { error: problem };
  const gate = await rateLimit({ key: `chat-upload:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Try again in ${waitText(gate.retryAfter)}.` };

  const path = `${attachmentFolder(room.scope, room.id)}/${randomUUID().slice(0, 8)}-${safeFileName(name)}`;
  const contentType = chatContentType(name);
  try {
    return { ok: true, path, contentType, uploadUrl: await signedUploadUrl(path, contentType) };
  } catch (e) {
    console.error("chat upload address failed", e.message);
    return { error: "Could not start the upload. Please try again." };
  }
}

// Sends a message, with a file when \`attachment\` ({ path, name }) is given. The size is read from storage, not from the
// browser.
export async function sendChatMessage(scope, id, { body, attachment } = {}) {
  const user = await requireUser(PATH);
  const gate = await rateLimit({ key: `chat-send:${user.id}`, max: 40, windowSeconds: 60 });
  if (!gate.ok) return { error: `You are sending messages too fast. Try again in ${waitText(gate.retryAfter)}.` };

  let file = null;
  if (attachment) {
    const path = String(attachment.path ?? "");
    let object = null;
    try {
      object = await headPrivate(path);
    } catch (e) {
      console.error("headPrivate failed", e.message);
    }
    if (!object) return { error: "The upload did not finish. Please try again." };
    file = { path, name: String(attachment.name ?? ""), size: object.size };
  }
  const res = await sendMessage({ scope: scopeOf(scope), id: String(id ?? ""), userId: user.id, body, attachment: file });
  if (!res.ok) {
    if (file) await deletePrivate([file.path]);
    return { error: res.error };
  }
  await notifyRealtime(res.notify);
  return { ok: true, message: res.message };
}

// The latest messages of a room, or the ones before / after a given message.
export async function loadChatMessages(scope, id, { before, after } = {}) {
  const user = await requireUser(PATH);
  const page = await loadMessages({ scope: scopeOf(scope), id: String(id ?? ""), userId: user.id, before: before ? String(before) : undefined, after: after ? String(after) : undefined });
  return page ? { ok: true, ...page } : { error: "You cannot open this chat." };
}

export async function removeChatMessage(messageId) {
  const user = await requireUser(PATH);
  const res = await deleteMessage({ messageId: String(messageId ?? ""), userId: user.id });
  if (!res.ok) return res;
  await deletePrivate([res.removedPath]);
  await notifyRealtime(res.notify);
  return { ok: true };
}

// The sender changes the text of their own message.
export async function editChatMessage(messageId, body) {
  const user = await requireUser(PATH);
  const gate = await rateLimit({ key: `chat-edit:${user.id}`, max: 60, windowSeconds: 60 });
  if (!gate.ok) return { error: `You are editing too fast. Try again in ${waitText(gate.retryAfter)}.` };
  const res = await editMessage({ messageId: String(messageId ?? ""), userId: user.id, body });
  if (!res.ok) return res;
  await notifyRealtime(res.notify);
  return { ok: true, message: res.message };
}

// The creator pins or unpins a message.
export async function pinChatMessage(messageId, pinned) {
  const user = await requireUser(PATH);
  const res = await pinMessage({ messageId: String(messageId ?? ""), userId: user.id, pinned: Boolean(pinned) });
  if (!res.ok) return res;
  await notifyRealtime(res.notify);
  return { ok: true };
}

export async function markChatRead(scope, id) {
  const user = await requireUser(PATH);
  return markRead({ scope: scopeOf(scope), id: String(id ?? ""), userId: user.id });
}

// Opens the conversation with someone, starting it when there is none yet. A creator passes a student's id, a student
// passes a creator's id.
export async function openConversation(otherId) {
  const user = await requireUser(PATH);
  const school = await mySchool(user.id, user.email);
  if (school && !hasModule(school.member, "community")) return { error: "You don't have access to this." };
  const own = school?.creator;
  const res = own
    ? await startConversation({ creatorId: own.id, studentId: String(otherId ?? ""), byUserId: user.id })
    : await startConversation({ creatorId: String(otherId ?? ""), studentId: user.id, byUserId: user.id });
  return res;
}
