"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { encrypt } from "@/lib/crypto";
import { slugSchema } from "@/lib/slug";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { accountNumberSchema, destinationLabel, ifscSchema, legalNameSchema, panSchema, upiSchema } from "@/lib/payout-details";
import { phoneSchema } from "@/lib/validation";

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
  revalidatePath(PATH, "layout");
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------- payout details

// Where the creator wants to be paid. The PAN and account number are encrypted before they reach
// the database and are never sent back to the browser. Any change puts the details back to
// "waiting for verification", and an admin checks them before the first payout.
export async function savePayoutAccount(formData) {
  const { creator } = await requireCreator(PATH);

  const open = await db.payout.count({ where: { creatorId: creator.id, status: "REQUESTED" } });
  if (open > 0) return { error: "A payout is being processed. You can change your payout details once it is paid." };

  const existing = await db.payoutAccount.findUnique({ where: { creatorId: creator.id } });
  const text = (key) => String(formData.get(key) ?? "").trim();
  const fieldErrors = {};

  const name = legalNameSchema.safeParse(text("legalName"));
  if (!name.success) fieldErrors.legalName = name.error.issues[0].message;

  // A blank PAN or account number keeps the saved one.
  let panPlain = null;
  if (text("pan")) {
    const pan = panSchema.safeParse(text("pan"));
    if (pan.success) panPlain = pan.data;
    else fieldErrors.pan = pan.error.issues[0].message;
  } else if (!existing) {
    fieldErrors.pan = "Enter your PAN";
  }

  let accountPlain = null;
  if (text("accountNumber")) {
    const acc = accountNumberSchema.safeParse(text("accountNumber"));
    if (!acc.success) fieldErrors.accountNumber = acc.error.issues[0].message;
    else if (text("accountNumber") !== text("accountNumberConfirm")) fieldErrors.accountNumberConfirm = "The account numbers do not match";
    else accountPlain = acc.data;
  }

  let ifsc = existing?.ifsc ?? null;
  if (text("ifsc")) {
    const i = ifscSchema.safeParse(text("ifsc"));
    if (i.success) ifsc = i.data;
    else fieldErrors.ifsc = i.error.issues[0].message;
  } else {
    ifsc = null;
  }

  let upiId = null;
  if (text("upiId")) {
    const u = upiSchema.safeParse(text("upiId"));
    if (u.success) upiId = u.data;
    else fieldErrors.upiId = u.error.issues[0].message;
  }

  const hasBank = Boolean(accountPlain || existing?.accountEnc);
  if (hasBank && !ifsc && !fieldErrors.ifsc) fieldErrors.ifsc = "Enter the IFSC code";
  if (!hasBank && ifsc && !fieldErrors.accountNumber) fieldErrors.accountNumber = "Enter the account number for this IFSC code";
  if (!hasBank && !upiId && !fieldErrors.upiId && !fieldErrors.accountNumber) {
    fieldErrors.accountNumber = "Add a bank account or a UPI ID";
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const changed =
    !existing ||
    panPlain !== null ||
    accountPlain !== null ||
    name.data !== existing.legalName ||
    ifsc !== existing.ifsc ||
    upiId !== existing.upiId;
  if (!changed) return { ok: true, unchanged: true };

  const data = {
    legalName: name.data,
    panEnc: panPlain ? encrypt(panPlain) : existing.panEnc,
    panLast4: panPlain ? panPlain.slice(-4) : existing.panLast4,
    accountEnc: accountPlain ? encrypt(accountPlain) : existing?.accountEnc ?? null,
    accountLast4: accountPlain ? accountPlain.slice(-4) : existing?.accountLast4 ?? null,
    ifsc,
    upiId,
    status: "PENDING",
    statusNote: null,
    verifiedAt: null,
  };
  await db.payoutAccount.upsert({ where: { creatorId: creator.id }, create: { creatorId: creator.id, ...data }, update: data });
  revalidatePath(PATH, "layout");
  revalidatePath("/dashboard", "layout");
  return { ok: true, destination: destinationLabel(data) };
}

// ---------------------------------------------------------------- phone number

// The phone number is not what the account is signed in with (that is the email), so it can be
// changed here. It is kept in the normal +91XXXXXXXXXX form.
export async function savePhone(formData) {
  const { user } = await requireCreator(PATH);
  const parsed = phoneSchema.safeParse(String(formData.get("phone") ?? ""));
  if (!parsed.success) return { error: "Please fix the highlighted field.", fieldErrors: { phone: parsed.error.issues[0].message } };
  await db.user.update({ where: { id: user.id }, data: { phone: parsed.data } });
  revalidatePath(PATH, "layout");
  return { ok: true };
}
