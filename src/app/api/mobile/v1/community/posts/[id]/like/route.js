import { toggleLike } from "@/lib/community";
import { onPostLiked } from "@/lib/gamification";
import { fail, json, limited, mobileUser } from "@/lib/mobile-api";

// POST: likes the post, or takes the like back. Returns { liked, likes }.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "like", { max: 300, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { id } = await params;
  const postId = String(id ?? "");
  const res = await toggleLike({ postId, userId: who.user.id });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  if (res.liked) await onPostLiked({ userId: who.user.id, postId });
  return json({ liked: res.liked, likes: res.likes });
}
