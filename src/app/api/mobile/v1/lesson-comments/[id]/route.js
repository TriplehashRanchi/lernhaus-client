import { removeComment } from "@/lib/comments";
import { fail, json, mobileUser } from "@/lib/mobile-api";

// DELETE: removes a lesson comment the student wrote (with its replies).
export async function DELETE(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const res = await removeComment({ userId: who.user.id, commentId: String(id ?? "") });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  return json({ ok: true });
}
