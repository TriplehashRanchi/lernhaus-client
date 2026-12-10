import { markRead } from "@/lib/chat";
import { fail, json, mobileUser } from "@/lib/mobile-api";
import { scopeOf } from "../room";

// POST: marks everything in the chat as read.
export async function POST(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { scope: s, id } = await params;
  const res = await markRead({ scope: scopeOf(s), id: String(id ?? ""), userId: who.user.id });
  if (res.error) return fail(res.error, 404, { code: "not_found" });
  return json({ ok: true });
}
