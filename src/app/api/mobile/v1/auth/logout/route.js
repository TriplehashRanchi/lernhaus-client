import { createAdminClient } from "@/lib/supabase/admin";
import { bearerToken, json } from "@/lib/mobile-api";

// POST: ends the session on the server, so a stolen token stops working. The app also forgets its tokens.
export async function POST(request) {
  const token = bearerToken(request);
  if (token) {
    try {
      await createAdminClient().auth.admin.signOut(token);
    } catch (error) {
      console.error("mobile logout failed", error?.message);
    }
  }
  return json({ ok: true });
}
