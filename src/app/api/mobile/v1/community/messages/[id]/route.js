import { deleteMessage, editMessage } from "@/lib/chat";
import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";
import { deletePrivate } from "@/lib/r2";
import { notifyRealtime } from "@/lib/realtime";

// PATCH { body }: changes the text of the student's own message. Returns { message }.
export async function PATCH(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "chat-edit", { max: 60, windowSeconds: 60, by: who.user.id });
  if (slow) return slow;
  const { id } = await params;
  const { body } = await readJson(request);
  const res = await editMessage({ messageId: String(id ?? ""), userId: who.user.id, body });
  if (!res.ok) return fail(res.error, 403, { code: "forbidden" });
  await notifyRealtime(res.notify);
  return json({ message: res.message });
}

// DELETE: deletes the student's own message (its text and file go; the chat shows "Message deleted").
export async function DELETE(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const res = await deleteMessage({ messageId: String(id ?? ""), userId: who.user.id });
  if (!res.ok) return fail(res.error, 403, { code: "forbidden" });
  if (res.removedPath) await deletePrivate([res.removedPath]);
  await notifyRealtime(res.notify);
  return json({ ok: true });
}
