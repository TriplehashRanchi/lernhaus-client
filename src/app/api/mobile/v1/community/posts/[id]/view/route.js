import { recordView } from "@/lib/community";
import { json, mobileUser } from "@/lib/mobile-api";

// POST: counts the student's first look at a post. Safe to send again.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { id } = await params;
  const res = await recordView({ postId: String(id ?? ""), userId: who.user.id });
  return json({ ok: res.ok });
}
