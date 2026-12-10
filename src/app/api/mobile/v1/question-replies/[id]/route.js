import { removeReply } from "@/lib/qna";
import { deletePublicUrls } from "@/lib/r2";
import { fail, json, mobileUser } from "@/lib/mobile-api";

// DELETE: removes a reply the student wrote, with its picture.
export async function DELETE(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const res = await removeReply({ userId: who.user.id, replyId: String(id ?? "") });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  await deletePublicUrls(res.images);
  return json({ ok: true });
}
