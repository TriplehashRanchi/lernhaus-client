"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireCreator, requireModule, requireOwner } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { slugSchemaKeeping } from "@/lib/slug";
import { readImage, uploadPublicImage } from "@/lib/storage";
import { accountNumberSchema, destinationLabel, ifscSchema, legalNameSchema, panSchema, upiSchema } from "@/lib/payout-details";
import { nameSchema, phoneSchema } from "@/lib/validation";
import { DEMO_LOCKED, profileLocked, removeAvatar, setAvatar } from "@/lib/profile";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { cleanSocialLinks, SOCIAL_SITES } from "@/lib/storefront";
import { cleanSections } from "@/lib/storefront-sections";

const PATH = "/dashboard/settings";

// The creator's current link is accepted as it is, even if it is now a reserved name.
const profileSchema = (currentSlug) =>
  z.object({
    displayName: z.string().trim().min(2, "Enter your display name").max(60, "Use 60 characters or fewer"),
    slug: slugSchemaKeeping(currentSlug),
    bio: z.string().trim().max(500, "Use 500 characters or fewer"),
  });

// ---------------------------------------------------------------- profile

export async function saveProfile(formData) {
  const { user, creator } = await requireModule("storefront", PATH);

  const parsed = profileSchema(creator.slug).safeParse({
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
    if (!image.empty) avatarUrl = await uploadPublicImage(user.id, image, "avatar");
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

// ---------------------------------------------------------------- storefront

const storefrontSchema = z.object({
  tagline: z.string().trim().max(90, "Use 90 characters or fewer"),
});

// The banner, the one-line tagline and the links shown on /c/[slug].
export async function saveStorefront(formData) {
  const { user, creator } = await requireModule("storefront", "/dashboard/storefront/edit");

  const parsed = storefrontSchema.safeParse({ tagline: String(formData.get("tagline") ?? "") });
  const fieldErrors = {};
  if (!parsed.success) for (const i of parsed.error.issues) fieldErrors[i.path[0]] ??= i.message;

  const input = Object.fromEntries(SOCIAL_SITES.map(({ key }) => [key, formData.get(key)]));
  const { links, errors } = cleanSocialLinks(input);
  Object.assign(fieldErrors, errors);

  const image = await readImage(formData.get("cover"));
  if (image.error) fieldErrors.cover = image.error;
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  // The ids of the published offers to list; every other published offer of this creator is hidden.
  const listed = formData.getAll("listed").map(String);
  // Every offer, top to bottom, as the creator arranged them.
  const order = formData.getAll("order").map(String);

  // The rows of the page (the default row and any groups), as arranged in the editor.
  let sections = null;
  if (formData.get("sections") != null) {
    let parsedSections;
    try {
      parsedSections = JSON.parse(String(formData.get("sections")));
    } catch {
      return { error: "The sections could not be read. Refresh the page and try again." };
    }
    const own = await db.offer.findMany({ where: { creatorId: creator.id }, select: { id: true } });
    const cleaned = cleanSections(parsedSections, own.map((o) => o.id));
    if (cleaned.error) return { error: cleaned.error };
    sections = cleaned.sections;
  }

  let coverUrl;
  try {
    if (!image.empty) coverUrl = await uploadPublicImage(user.id, image, "cover");
    else if (formData.get("removeCover") === "1") coverUrl = null;
  } catch (e) {
    console.error("cover upload failed", e);
    return { error: "Could not upload the banner. Please try again.", fieldErrors: { cover: "Upload failed" } };
  }

  try {
    await db.$transaction([
      db.creator.update({
        where: { id: creator.id },
        data: {
          tagline: parsed.data.tagline || null,
          socialLinks: Object.keys(links).length ? links : null,
          ...(coverUrl !== undefined ? { coverUrl } : {}),
        },
      }),
      // Only this creator's own offers can be changed, whatever ids the browser sends.
      db.offer.updateMany({ where: { creatorId: creator.id, status: "PUBLISHED", id: { in: listed } }, data: { showOnStorefront: true } }),
      db.offer.updateMany({ where: { creatorId: creator.id, status: "PUBLISHED", id: { notIn: listed } }, data: { showOnStorefront: false } }),
      ...order.map((id, storefrontPosition) => db.offer.updateMany({ where: { id, creatorId: creator.id }, data: { storefrontPosition } })),
      // The rows are written afresh each time: nothing else points at them.
      ...(sections
        ? [
            db.storefrontSection.deleteMany({ where: { creatorId: creator.id } }),
            ...sections.map((s, position) =>
              db.storefrontSection.create({
                data: {
                  creatorId: creator.id,
                  kind: s.kind,
                  title: s.title,
                  visible: s.visible,
                  layout: s.layout,
                  position,
                  items: { create: s.offerIds.map((offerId, at) => ({ offerId, position: at })) },
                },
              })
            ),
          ]
        : []),
    ]);
  } catch (e) {
    console.error("saveStorefront failed", e);
    return { error: "Something went wrong. Please try again." };
  }
  revalidatePath("/dashboard/storefront", "layout");
  revalidatePath(`/c/${creator.slug}`);
  return { ok: true, links };
}

// ---------------------------------------------------------------- payout details

// Where the creator wants to be paid. The PAN and account number are encrypted before they reach
// the database and are never sent back to the browser. Any change puts the details back to
// "waiting for verification", and an admin checks them before the first payout.
export async function savePayoutAccount(formData) {
  // Payout details are the owner's alone, whatever a team member can do.
  const { creator } = await requireOwner(PATH);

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

// ---------------------------------------------------------------- a team member's own details

// A team member saves their own name, phone and photo (the school's profile is the owner's). FormData: name, phone, and
// either avatar (a file) or removeAvatar=1. Returns { ok } or { error, fieldErrors }.
export async function saveMemberProfile(formData) {
  const { user, member } = await requireCreator("/dashboard/settings/me");
  if (!member) return { error: "Your own profile is under Personal information." };
  if (profileLocked(user)) return { error: DEMO_LOCKED };
  const gate = await rateLimit({ key: `profile:${user.id}`, max: 30, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many changes. Try again in ${waitText(gate.retryAfter)}.` };

  // The name only: the phone number has its own page (Update number/email).
  const name = nameSchema.safeParse(String(formData.get("name") ?? ""));
  if (!name.success) return { error: "Please fix the highlighted field.", fieldErrors: { name: name.error.issues[0].message } };
  await db.user.update({ where: { id: user.id }, data: { name: name.data } });

  const file = formData.get("avatar");
  if (file && typeof file !== "string" && file.size > 0) {
    const photo = await setAvatar(user, Buffer.from(await file.arrayBuffer()));
    if (!photo.ok) return { error: photo.error, fieldErrors: { avatar: photo.error } };
  } else if (formData.get("removeAvatar") === "1" && user.avatarUrl) {
    await removeAvatar(user);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
