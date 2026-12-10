import { addComment, listComments } from "@/lib/comments";
import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";

// The comments under a lesson, as on the website (lib/comments.js decides who may read and write them).

// GET ?take=20: the newest comments, each with its replies. Returns { me, total, comments }.
export async function GET(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const take = new URL(request.url).searchParams.get("take");
  const res = await listComments({ userId: who.user.id, lessonId: String(id ?? ""), take });
  if (res.error) return fail(res.error, 404, { code: "not_found" });
  return json({ me: res.me, total: res.total, comments: res.comments });
}

// POST { body, parentId? }: a comment, or a reply to one. Returns { id }.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const { body, parentId } = await readJson(request);
  const slow = await limited(request, "lesson-comment", { max: 60, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const res = await addComment({ userId: who.user.id, lessonId: String(id ?? ""), parentId: parentId ? String(parentId) : null, body });
  if (res.error) return fail(res.error, 400, { code: "invalid" });
  return json({ id: res.id }, 201);
}
