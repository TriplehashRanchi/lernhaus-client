"use server";

import { isAcademy } from "@/lib/site";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { syncUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, rateLimit, waitText } from "@/lib/rate-limit";
import { DEMO_CREATOR_EMAIL, DEMO_STUDENT_EMAIL } from "@/lib/demo/constants";

const FAILED = { error: "Could not open the demo. Please try again." };

// Signs this browser into the shared demo school without an emailed code. The address is always one of the
// two fixed demo addresses (never taken from the request), and only an account that already exists is used.
// Never throws: problems come back as { error }; success redirects.
export async function enterDemo(as) {
  if (isAcademy()) return { error: "There is no demo here." };
  const creator = as === "creator";
  if (!creator && as !== "student") return FAILED;
  const email = creator ? DEMO_CREATOR_EMAIL : DEMO_STUDENT_EMAIL;

  let destination;
  try {
    const gate = await rateLimit({ key: `demo:ip:${await clientIp()}`, max: 30, windowSeconds: 600 });
    if (!gate.ok) return { error: `Too many tries. Please wait ${waitText(gate.retryAfter)} and try again.` };

    // Never mint a login for an account that is not there (generateLink would create it).
    const row = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (!row) return FAILED;

    const supabase = await createClient();
    // Leave any current session (this browser only: others may be in the demo too).
    await supabase.auth.signOut({ scope: "local" });

    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = data?.properties?.hashed_token;
    if (error || !tokenHash) {
      console.error("demo generateLink failed", error?.message ?? "no token returned");
      return FAILED;
    }
    // If the database and Supabase have drifted apart, generateLink makes a brand-new auth user: refuse that.
    if (data.user?.id !== row.id || data.user?.email !== email) {
      console.error("demo generateLink returned a different account than the demo user's");
      return FAILED;
    }
    const result = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (result.error || !result.data?.user) {
      console.error("demo verifyOtp failed", result.error?.message ?? "no user returned");
      return FAILED;
    }
    await syncUser(result.data.user);
    destination = creator ? "/dashboard" : "/learn";
  } catch (e) {
    console.error("enterDemo failed", e);
    return FAILED;
  }
  // redirect() works by throwing, so it stays outside the try block.
  redirect(destination);
}
