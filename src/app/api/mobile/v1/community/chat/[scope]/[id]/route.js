import { loadMessages, sendMessage } from "@/lib/chat";
import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";
import { deletePrivate, headPrivate } from "@/lib/r2";
import { notifyRealtime } from "@/lib/realtime";
import { roomTitle, scopeOf } from "./room";

// A chat: a channel's group chat (scope "channel") or the student's conversation with their school (scope "dm").

// GET ?before=<messageId> | ?after=<messageId>: a page of messages, oldest first (the newest page by default), the pinned
// messages, whether the student may write, and the chat's name and picture.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { scope: s, id } = await params;
  const scope = scopeOf(s);
  const q = new URL(request.url).searchParams;
  const page = await loadMessages({ scope, id: String(id ?? ""), userId: who.user.id, before: q.get("before") || undefined, after: q.get("after") || undefined });
  if (!page) return fail("This chat was not found.", 404, { code: "not_found" });
  return json({ ...page, title: await roomTitle(scope, page.room.id) });
}

// POST { body, attachment?: { path, name } }: sends a message. A file must first be uploaded with .../upload; its size is
// read from storage, not taken from the phone.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "chat-send", { max: 40, windowSeconds: 60, by: who.user.id });
  if (slow) return slow;
  const { scope: s, id } = await params;
  const { body, attachment } = await readJson(request);

  let file = null;
  if (attachment) {
    const path = String(attachment.path ?? "");
    const object = await headPrivate(path).catch(() => null);
    if (!object) return fail("The upload did not finish. Please try again.", 400, { code: "upload" });
    file = { path, name: String(attachment.name ?? ""), size: object.size };
  }
  const res = await sendMessage({ scope: scopeOf(s), id: String(id ?? ""), userId: who.user.id, body, attachment: file });
  if (!res.ok) {
    if (file) await deletePrivate([file.path]);
    return fail(res.error, 403, { code: "forbidden" });
  }
  await notifyRealtime(res.notify);
  return json({ message: res.message });
}
