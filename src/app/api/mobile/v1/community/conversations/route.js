import { startConversation } from "@/lib/chat";
import { fail, json, mobileUser, readJson } from "@/lib/mobile-api";

// POST { creatorId }: opens the conversation with a school the student learns from, starting it if needed. Returns { id }.
export async function POST(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const { creatorId } = await readJson(request);
  const res = await startConversation({ creatorId: String(creatorId ?? ""), studentId: who.user.id, byUserId: who.user.id });
  if (res.error) return fail(res.error, 403, { code: "forbidden" });
  return json({ id: res.id });
}
