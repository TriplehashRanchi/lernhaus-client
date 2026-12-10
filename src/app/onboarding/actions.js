"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { mySchool, requireUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-emails";
import { isDemoEmail } from "@/lib/demo/constants";
import { slugSchema } from "@/lib/slug";
import { canCreateSchool } from "@/lib/academy";
import { site, isAcademy } from "@/lib/site";
import { readImage, uploadPublicImage } from "@/lib/storage";

const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your display name").max(60, "Use 60 characters or fewer"),
  slug: slugSchema,
  bio: z.string().trim().max(500, "Use 500 characters or fewer").optional(),
});

// Creates the creator profile and promotes the user from STUDENT to CREATOR.
export async function createCreatorProfile(_prev, formData) {
  const user = await requireUser("/onboarding");
  if (isAdminEmail(user.email)) redirect("/admin");
  // The demo accounts never become creators of their own (while a reset runs, the demo creator is briefly gone).
  if (isDemoEmail(user.email)) redirect("/demo");
  // The owner of a school, or someone on a school's team, already has a dashboard.
  if (await mySchool(user.id, user.email)) redirect("/dashboard");
  if ((await db.enrollment.count({ where: { userId: user.id } })) > 0) redirect("/learn");
  if ((await db.affiliate.count({ where: { userId: user.id } })) > 0) redirect("/learn/affiliate");

  const values = {
    displayName: String(formData.get("displayName") ?? ""),
    // An academy's one school always lives at the link set in its customer folder.
    slug: isAcademy() ? site.school.slug : String(formData.get("slug") ?? ""),
    bio: String(formData.get("bio") ?? ""),
  };
  if (!(await canCreateSchool(user.email))) return { errors: { form: "This academy already has an owner." }, values };

  const parsed = profileSchema.safeParse(values);
  const errors = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors[issue.path[0]] ??= issue.message;
  }

  const image = await readImage(formData.get("avatar"));
  if (image.error) errors.avatar = image.error;

  if (parsed.success && !errors.slug) {
    const taken = await db.creator.findUnique({ where: { slug: parsed.data.slug } });
    if (taken) errors.slug = "This link is already taken. Try another";
  }
  if (Object.keys(errors).length) return { errors, values };

  let avatarUrl = null;
  if (!image.empty) {
    try {
      avatarUrl = await uploadPublicImage(user.id, image, "avatar");
    } catch (err) {
      console.error("avatar upload failed", err);
      return { errors: { avatar: "Could not upload the image. Try again or skip it for now." }, values };
    }
  }

  try {
    await db.$transaction([
      db.creator.create({
        data: {
          userId: user.id,
          slug: parsed.data.slug,
          displayName: parsed.data.displayName,
          bio: parsed.data.bio || null,
          avatarUrl,
        },
      }),
      // Never downgrade an ADMIN.
      db.user.updateMany({ where: { id: user.id, role: "STUDENT" }, data: { role: "CREATOR" } }),
    ]);
  } catch (err) {
    // Two people claiming the same slug at once.
    if (err?.code === "P2002") {
      return { errors: { slug: "This link is already taken. Try another" }, values };
    }
    console.error("createCreatorProfile failed", err);
    return { errors: { form: "Something went wrong. Please try again." }, values };
  }

  redirect("/dashboard");
}
