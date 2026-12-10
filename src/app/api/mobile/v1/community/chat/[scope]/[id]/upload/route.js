import { randomUUID } from "node:crypto";
import { attachmentFolder, checkChatFile, openRoom } from "@/lib/chat";
import { chatContentType } from "@/lib/chat-constants";
import { safeFileName } from "@/lib/lesson-files";
import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";
import { signedUploadUrl } from "@/lib/r2";
import { scopeOf } from "../room";

// POST { name, size }: step 1 of sending a file. Returns a one-file upload address ({ path, contentType, uploadUrl }); the
// phone uploads the file straight to storage with that Content-Type, then sends the message with { path, name }.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { scope: s, id } = await params;
  const room = await openRoom({ scope: scopeOf(s), id: String(id ?? ""), userId: who.user.id });
  if (!room) return fail("This chat was not found.", 404, { code: "not_found" });
  if (!room.canWrite) return fail("Only the creator can write in this chat.", 403, { code: "forbidden" });
  const { name, size } = await readJson(request);
  const problem = checkChatFile({ name: String(name ?? ""), size: Number(size) });
  if (problem) return fail(problem, 400, { code: "invalid" });
  const slow = await limited(request, "chat-upload", { max: 60, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;

  const path = `${attachmentFolder(room.scope, room.id)}/${randomUUID().slice(0, 8)}-${safeFileName(String(name))}`;
  const contentType = chatContentType(String(name));
  try {
    return json({ path, contentType, uploadUrl: await signedUploadUrl(path, contentType) });
  } catch (e) {
    console.error("chat upload address failed", e.message);
    return fail("Could not start the upload. Please try again.", 500, { code: "failed" });
  }
}
