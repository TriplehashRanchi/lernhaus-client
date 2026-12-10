import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";
import { blockUser, listBlocked } from "@/lib/moderation";

// GET: the people the student blocked. Returns { people: [{ id, name, avatarUrl, at }] }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json({ people: await listBlocked({ userId: who.user.id }) });
}

// POST { userId }: blocks another student; their comments and chat messages are hidden from this student. Returns { ok }.
export async function POST(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "block", { max: 60, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { userId } = await readJson(request);
  const res = await blockUser({ userId: who.user.id, targetId: userId });
  if (!res.ok) return fail(res.error, 400, { code: "invalid" });
  return json({ ok: true });
}
