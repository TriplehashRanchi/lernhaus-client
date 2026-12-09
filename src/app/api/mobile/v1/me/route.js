import { json, mobileUser, publicUser } from "@/lib/mobile-api";

// GET: who is signed in.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  return json({ user: publicUser(who.user) });
}
