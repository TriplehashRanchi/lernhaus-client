import { deleteComment } from "@/lib/community";
import { onCommentRemoved } from "@/lib/gamification";
import { fail, json, mobileUser } from "@/lib/mobile-api";

// DELETE: removes the student's own comment. Returns { comments } (the new number under the post).
export async function DELETE(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const commentId = String(id ?? "");
  const res = await deleteComment({ commentId, userId: who.user.id });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  await onCommentRemoved({ commentId });
  return json({ comments: res.comments });
}
