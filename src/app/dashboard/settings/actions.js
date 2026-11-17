"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { decrypt, encrypt } from "@/lib/crypto";
import { slugSchema } from "@/lib/slug";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { KEY_ID_PATTERN, keyMode, verifyRazorpayKeys } from "@/lib/razorpay";

const PATH = "/dashboard/settings";

const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your display name").max(60, "Use 60 characters or fewer"),
  slug: slugSchema,
  bio: z.string().trim().max(500, "Use 500 characters or fewer"),
});

// ---------------------------------------------------------------- profile

export async function saveProfile(formData) {
  const { user, creator } = await requireCreator(PATH);

  const parsed = profileSchema.safeParse({
    displayName: String(formData.get("displayName") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    bio: String(formData.get("bio") ?? ""),
  });
  const fieldErrors = {};
  if (!parsed.success) for (const i of parsed.error.issues) fieldErrors[i.path[0]] ??= i.message;

  const image = await readImage(formData.get("avatar"));
  if (image.error) fieldErrors.avatar = image.error;

  if (parsed.success && parsed.data.slug !== creator.slug) {
    const taken = await db.creator.findFirst({ where: { slug: parsed.data.slug, NOT: { id: creator.id } }, select: { id: true } });
    if (taken) fieldErrors.slug = "This link is already taken. Try another";
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  let avatarUrl;
  try {
    if (!image.empty) avatarUrl = await uploadPublicImage(await createClient(), user.id, image, "avatar");
    else if (formData.get("removeAvatar") === "1") avatarUrl = null;
  } catch (e) {
    console.error("avatar upload failed", e);
    return { error: "Could not upload the photo. Please try again.", fieldErrors: { avatar: "Upload failed" } };
  }

  try {
    await db.creator.update({
      where: { id: creator.id },
      data: {
        displayName: parsed.data.displayName,
        slug: parsed.data.slug,
        bio: parsed.data.bio || null,
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
      },
    });
  } catch (e) {
    if (e?.code === "P2002") return { error: "This link is already taken.", fieldErrors: { slug: "This link is already taken. Try another" } };
    console.error("saveProfile failed", e);
    return { error: "Something went wrong. Please try again." };
  }
  revalidatePath(PATH);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

// --------------------------------------------------------------- razorpay

// Saves the keys only after Razorpay accepts them, so a stored key pair always works.
// Secrets are encrypted before they reach the database and are never sent back to the browser.
export async function saveRazorpay(formData) {
  const { creator } = await requireCreator(PATH);
  const keyId = String(formData.get("keyId") ?? "").trim();
  const secretInput = String(formData.get("keySecret") ?? "").trim();
  const webhookInput = String(formData.get("webhookSecret") ?? "").trim();

  const fieldErrors = {};
  if (!KEY_ID_PATTERN.test(keyId)) fieldErrors.keyId = "Enter your Key ID. It starts with rzp_test_ or rzp_live_";
  if (secretInput.length > 200) fieldErrors.keySecret = "That Key Secret is too long";
  if (webhookInput.length > 200) fieldErrors.webhookSecret = "That webhook secret is too long";

  // Leaving the secret blank keeps the saved one, but only for the same Key ID.
  const sameKey = creator.razorpayKeyId === keyId;
  let secret = secretInput;
  if (!secret && sameKey && creator.razorpayKeySecret) secret = decrypt(creator.razorpayKeySecret);
  if (!secret && !fieldErrors.keySecret) fieldErrors.keySecret = "Enter your Key Secret";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const check = await verifyRazorpayKeys(keyId, secret);
  if (!check.ok) return { error: check.error, fieldErrors: { keySecret: "Not accepted by Razorpay" } };

  await db.creator.update({
    where: { id: creator.id },
    data: {
      razorpayKeyId: keyId,
      razorpayKeySecret: encrypt(secret),
      // A webhook secret belongs to one Razorpay account: a new Key ID invalidates the old one.
      razorpayWebhookSecret: webhookInput ? encrypt(webhookInput) : sameKey ? creator.razorpayWebhookSecret : null,
    },
  });
  revalidatePath(PATH);
  revalidatePath("/dashboard", "layout");
  return { ok: true, mode: keyMode(keyId) };
}

// Re-checks the saved keys, for example after rotating them in Razorpay.
export async function testRazorpay() {
  const { creator } = await requireCreator(PATH);
  if (!creator.razorpayKeyId || !creator.razorpayKeySecret) return { error: "Razorpay is not connected yet." };
  const check = await verifyRazorpayKeys(creator.razorpayKeyId, decrypt(creator.razorpayKeySecret));
  return check.ok ? { ok: true, mode: keyMode(creator.razorpayKeyId) } : { error: check.error };
}

export async function disconnectRazorpay() {
  const { creator } = await requireCreator(PATH);
  const live = await db.offer.count({ where: { creatorId: creator.id, status: "PUBLISHED", type: "ONE_TIME" } });
  if (live > 0) {
    return { error: `You have ${live} published paid ${live === 1 ? "offer" : "offers"}. Unpublish ${live === 1 ? "it" : "them"} before disconnecting Razorpay.` };
  }
  await db.creator.update({
    where: { id: creator.id },
    data: { razorpayKeyId: null, razorpayKeySecret: null, razorpayWebhookSecret: null },
  });
  revalidatePath(PATH);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
