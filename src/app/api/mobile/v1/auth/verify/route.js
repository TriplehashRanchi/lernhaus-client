import { syncUser } from "@/lib/auth";
import { verifyEmailCode } from "@/lib/login-code";
import { NOT_A_STUDENT, fail, ipOf, isStudentAccount, json, limited, publicUser, readJson, sessionOf } from "@/lib/mobile-api";
import { createAnonClient } from "@/lib/supabase/anon";

// POST { email, code }: checks the emailed code and hands back the session the app keeps.
export async function POST(request) {
  const body = await readJson(request);
  const gate = await limited(request, "verify", { max: 30, windowSeconds: 600 });
  if (gate) return gate;
  try {
    const checked = await verifyEmailCode(createAnonClient(), { email: body.email, code: body.code, ip: ipOf(request) });
    if (!checked.ok) return fail(checked.message, checked.error === "rate" ? 429 : 400, { code: checked.error });
    if (!checked.session) return fail("We couldn't sign you in. Please try again.", 500, { code: "failed" });
    const user = await syncUser(checked.authUser);
    // A school owner or admin uses the website: no session is handed to this app.
    if (!(await isStudentAccount(user))) return fail(NOT_A_STUDENT, 403, { code: "not_a_student" });
    return json({ ok: true, session: sessionOf(checked.session), user: publicUser(user) });
  } catch (error) {
    console.error("mobile verify failed", error);
    return fail("We couldn't sign you in. Please try again.", 500, { code: "failed" });
  }
}
