import { loadPost } from "@/lib/community";
import { fail, json, mobileUser } from "@/lib/mobile-api";

// GET: one post, when it is meant for this student.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const found = await loadPost({ postId: String(id ?? ""), userId: who.user.id });
  if (!found || found.role !== "student") return fail("This post was not found.", 404, { code: "not_found" });
  return json({ post: found.post });
}
