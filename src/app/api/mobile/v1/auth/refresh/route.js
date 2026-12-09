import { fail, json, limited, readJson, sessionOf } from "@/lib/mobile-api";
import { createAnonClient } from "@/lib/supabase/anon";

// POST { refreshToken }: swaps an old session for a new one, so the student stays signed in.
export async function POST(request) {
  const body = await readJson(request);
  const refreshToken = typeof body.refreshToken === "string" ? body.refreshToken.trim() : "";
  if (!refreshToken || refreshToken.length > 500) return fail("Please sign in again.", 401, { code: "unauthorised" });
  const gate = await limited(request, "refresh", { max: 60, windowSeconds: 600 });
  if (gate) return gate;
  try {
    const { data, error } = await createAnonClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data?.session) return fail("Your session has ended. Please sign in again.", 401, { code: "unauthorised" });
    return json({ ok: true, session: sessionOf(data.session) });
  } catch (error) {
    console.error("mobile refresh failed", error);
    return fail("We could not renew your session. Please try again.", 500, { code: "failed" });
  }
}
