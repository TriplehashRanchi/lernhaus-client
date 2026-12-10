"use server";

import { revalidatePath } from "next/cache";
import { requireLearner, requireUser } from "@/lib/auth";
import { deleteAccountData, deleteSignIn } from "@/lib/account";
import { DEMO_LOCKED, profileLocked, removeAvatar, setAvatar, updateProfile } from "@/lib/profile";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { deletePrivate } from "@/lib/r2";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// A student deletes their own account from the website (the same rules as the app: see lib/account.js). The browser
// then goes to the login page.
export async function deleteMyAccount(confirm) {
  const user = await requireUser("/learn");
  const gate = await rateLimit({ key: `delete-account:${user.id}`, max: 5, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many tries. Try again in ${waitText(gate.retryAfter)}.` };
  const res = await deleteAccountData(user, confirm);
  if (!res.ok) return res;
  if (res.removedPaths.length) await deletePrivate(res.removedPaths).catch(() => {});
  await deleteSignIn(user.id, createAdminClient());
  // Clear this browser's session cookies too (the sign-in is already gone, so a failure here does not matter).
  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {}
  return { ok: true };
}

// A student saves their name, phone and photo (the e-mail stays: they sign in with it). FormData: name, phone, and
// either avatar (a file) or removeAvatar=1. Returns { ok } or { error, fieldErrors }.
export async function saveMyProfile(formData) {
  const user = await requireLearner("/learn/account/profile");
  if (profileLocked(user)) return { error: DEMO_LOCKED };
  const gate = await rateLimit({ key: `profile:${user.id}`, max: 30, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many changes. Try again in ${waitText(gate.retryAfter)}.` };

  const res = await updateProfile(user.id, { name: formData.get("name"), phone: formData.get("phone") });
  if (!res.ok) return res;

  const file = formData.get("avatar");
  if (file && typeof file !== "string" && file.size > 0) {
    const photo = await setAvatar(user, Buffer.from(await file.arrayBuffer()));
    if (!photo.ok) return { error: photo.error, fieldErrors: { avatar: photo.error } };
  } else if (formData.get("removeAvatar") === "1" && user.avatarUrl) {
    await removeAvatar(user);
  }
  revalidatePath("/learn", "layout");
  return { ok: true };
}
