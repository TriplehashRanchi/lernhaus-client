"use server";

import { createClient } from "@/lib/supabase/server";
import { safeNext, syncUser } from "@/lib/auth";

// Called by the browser right after a successful sign-in.
// Creates the app User row and returns a safe path to redirect to.
// Never throws: failures come back as { ok: false, error } so the form can show them.
export async function completeSignIn(next) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Your session could not be started. Please try again." };
    }
    await syncUser(user);
    return { ok: true, next: safeNext(next) };
  } catch (err) {
    console.error("completeSignIn failed", err);
    // Prisma unique violation on email: a User row exists under a different id.
    if (err?.code === "P2002") {
      return {
        ok: false,
        error:
          "This email is already linked to another account record. Please contact support.",
      };
    }
    return { ok: false, error: "We couldn't finish setting up your account. Please try again." };
  }
}
