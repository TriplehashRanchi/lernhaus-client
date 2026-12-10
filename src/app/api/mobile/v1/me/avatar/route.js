import { fail, json, limited, mobileUser, publicUser, readJson } from "@/lib/mobile-api";
import { DEMO_LOCKED, profileLocked, removeAvatar, setAvatar } from "@/lib/profile";

const MAX_BASE64 = Math.ceil((2 * 1024 * 1024 * 4) / 3) + 16; // a 2 MB photo, as base64

// POST { image: base64 of a JPG, PNG or WebP of up to 2 MB }: the student's new profile photo. Returns { user }.
export async function POST(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  if (profileLocked(who.user)) return fail(DEMO_LOCKED, 403, { code: "demo" });
  const slow = await limited(request, "avatar", { max: 20, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { image } = await readJson(request);
  if (typeof image !== "string" || !image) return fail("Choose a photo.", 400, { code: "invalid" });
  if (image.length > MAX_BASE64) return fail("Image must be 2 MB or smaller", 400, { code: "invalid" });
  const res = await setAvatar(who.user, Buffer.from(image, "base64"));
  if (!res.ok) return fail(res.error, 400, { code: "invalid" });
  return json({ user: publicUser(res.user) });
}

// DELETE: removes the profile photo (initials show instead). Returns { user }.
export async function DELETE(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  if (profileLocked(who.user)) return fail(DEMO_LOCKED, 403, { code: "demo" });
  const res = await removeAvatar(who.user);
  return json({ user: publicUser(res.user) });
}
