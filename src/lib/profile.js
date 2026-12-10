import { db } from "@/lib/db";
import { isDemoEmail } from "@/lib/demo/constants";
import { deletePublicUrls } from "@/lib/r2";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { nameSchema, phoneSchema } from "@/lib/validation";

// A student changing their own name, phone and photo (the e-mail is what they sign in with, so it stays). The same
// rules as the website's settings: a full name of 2 to 80 characters, an Indian mobile number (or none), and a JPG,
// PNG or WebP photo of up to 2 MB.

// The shared demo accounts are used by every visitor, so nobody may change them.
export const DEMO_LOCKED = "The demo account's profile can't be changed.";
export const profileLocked = (user) => isDemoEmail(user?.email);

// Returns { ok, user } or { error, fieldErrors }.
export async function updateProfile(userId, { name, phone }) {
  const fieldErrors = {};
  const n = nameSchema.safeParse(String(name ?? ""));
  if (!n.success) fieldErrors.name = n.error.issues[0].message;
  const rawPhone = String(phone ?? "").trim();
  let p = { success: true, data: null };
  if (rawPhone) {
    p = phoneSchema.safeParse(rawPhone);
    if (!p.success) fieldErrors.phone = p.error.issues[0].message;
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  const user = await db.user.update({ where: { id: userId }, data: { name: n.data, phone: p.data } });
  return { ok: true, user };
}

// A new photo, given as the file's bytes. The old one (if it was uploaded here) is removed. Returns { ok, user } or { error }.
export async function setAvatar(user, bytes) {
  if (!bytes?.length) return { error: "Choose a photo." };
  const image = await readImage(new File([bytes], "avatar"));
  if (image.error) return { error: image.error };
  let url;
  try {
    url = await uploadPublicImage(user.id, image, "avatar");
  } catch (e) {
    console.error("avatar upload failed", e?.message);
    return { error: "Could not upload the photo. Please try again." };
  }
  const updated = await db.user.update({ where: { id: user.id }, data: { avatarUrl: url } });
  if (user.avatarUrl && user.avatarUrl !== url) await deletePublicUrls([user.avatarUrl]);
  return { ok: true, user: updated };
}

export async function removeAvatar(user) {
  const updated = await db.user.update({ where: { id: user.id }, data: { avatarUrl: null } });
  if (user.avatarUrl) await deletePublicUrls([user.avatarUrl]);
  return { ok: true, user: updated };
}
