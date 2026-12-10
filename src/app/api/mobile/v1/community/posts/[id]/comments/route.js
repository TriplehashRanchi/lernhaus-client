import { addComment, commentTextSchema, loadComments } from "@/lib/community";
import { onComment } from "@/lib/gamification";
import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";

// GET ?skip=N: the comments under a post, oldest first.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const skip = Math.max(0, Math.floor(Number(new URL(request.url).searchParams.get("skip")) || 0));
  const page = await loadComments({ postId: String(id ?? ""), userId: who.user.id, skip });
  if (!page) return fail("This post was not found.", 404, { code: "not_found" });
  return json(page);
}

// POST { body }: adds a comment. Returns { id, comments } (the new number of comments).
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const parsed = commentTextSchema.safeParse((await readJson(request)).body ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message, 400, { code: "invalid" });
  const slow = await limited(request, "comment", { max: 60, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { id } = await params;
  const postId = String(id ?? "");
  const res = await addComment({ postId, userId: who.user.id, body: parsed.data });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  await onComment({ userId: who.user.id, postId, commentId: res.id });
  return json({ id: res.id, comments: res.comments });
}
