import { db } from "@/lib/db";
import { isAffiliate } from "@/lib/affiliates";
import { deleteAccountData, deleteSignIn } from "@/lib/account";
import { DEMO_LOCKED, profileLocked, updateProfile } from "@/lib/profile";
import { fail, json, limited, mobileUser, publicUser, readJson } from "@/lib/mobile-api";
import { deletePrivate } from "@/lib/r2";
import { createAdminClient } from "@/lib/supabase/admin";

// The storefront of the school the student joined most recently (like the website's Storefront tab), or null.
async function storefrontSlug(userId) {
  const latest = await db.enrollment.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { course: { select: { creator: { select: { slug: true } } } } } });
  return latest?.course.creator.slug ?? null;
}

// GET: who is signed in, and which parts of the app they have: `features.isAffiliate` shows the Affiliate page and
// `features.storefrontSlug` the Storefront tab (the website shows them on the same rules).
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const [affiliate, slug] = await Promise.all([isAffiliate(who.user.id), storefrontSlug(who.user.id)]);
  return json({ user: publicUser(who.user), features: { isAffiliate: affiliate, storefrontSlug: slug } });
}

// DELETE { confirm: "DELETE" }: deletes the student's account for good (see lib/account.js for what goes and what
// stays), then their sign-in, which ends every session. Returns { ok }.
export async function DELETE(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "delete-account", { max: 5, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { confirm } = await readJson(request);
  const res = await deleteAccountData(who.user, confirm);
  if (!res.ok) return fail(res.error, 400, { code: "invalid" });
  if (res.removedPaths.length) await deletePrivate(res.removedPaths).catch(() => {});
  await deleteSignIn(who.user.id, createAdminClient());
  return json({ ok: true });
}

// PATCH { name, phone }: changes the student's name and phone (an empty phone removes it). Returns { user }, or 400
// with { error, fieldErrors }.
export async function PATCH(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  if (profileLocked(who.user)) return fail(DEMO_LOCKED, 403, { code: "demo" });
  const slow = await limited(request, "profile", { max: 30, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { name, phone } = await readJson(request);
  const res = await updateProfile(who.user.id, { name, phone });
  if (!res.ok) return fail(res.error, 400, { code: "invalid", fieldErrors: res.fieldErrors });
  return json({ user: publicUser(res.user) });
}
