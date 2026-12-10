import { json, mobileUser } from "@/lib/mobile-api";
import { userTopic } from "@/lib/realtime";

// GET: what the app needs to listen for live chat signals, like the website does: the Supabase address and its public
// (anon) key, which every browser receives anyway, and the student's own topic. A signal carries no text or names; the
// app then asks this API for what is new, which checks access again. Chat topics are "chat-<scope>-<id>".
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? null;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? null;
  return json({ url: url && key ? url : null, key: url && key ? key : null, userTopic: userTopic(who.user.id) });
}
