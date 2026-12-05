import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { nameSchema, phoneSchema } from "@/lib/validation";
import { isAdminEmail } from "@/lib/admin-emails";
import { hasModule, schoolFor } from "@/lib/team";

// Only allow same-site relative paths to avoid open redirects.
export function safeNext(next, fallback = "/dashboard") {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}

// Creates (or updates) the app User row with the same id as auth.users.
// Name and phone come from user-controlled metadata, so they are validated
// before storing. They are only written on creation, so later profile edits
// are never overwritten by a login.
export async function syncUser(authUser) {
  const meta = authUser.user_metadata ?? {};
  const name = nameSchema.safeParse(meta.full_name ?? meta.name);
  const phone = phoneSchema.safeParse(meta.phone);
  // Most requests find the user unchanged, so read first and write only when needed.
  const existing = await db.user.findUnique({ where: { id: authUser.id } });
  if (existing && existing.email === authUser.email) return existing;
  return db.user.upsert({
    where: { id: authUser.id },
    create: {
      id: authUser.id,
      email: authUser.email,
      name: name.success ? name.data : null,
      phone: phone.success ? phone.data : null,
      avatarUrl: meta.avatar_url ?? meta.picture ?? null,
    },
    update: { email: authUser.email },
  });
}

// One account has one role, and each role has its own screens:
//   admin   -> /admin      (an email listed in ADMIN_EMAILS)
//   creator -> /dashboard  (has a creator profile)
//   student -> /learn      (everyone else)
// Someone who is two things uses two accounts. These guards send each role to its own home.
export const HOME = { admin: "/admin", creator: "/dashboard", student: "/learn" };

// For the creator dashboard: returns { user, creator, member }, or redirects to login / the right home.
// member is null for the school's owner, and the TeamMember row for someone on the owner's team.
export async function requireCreator(path = "/dashboard") {
  // The session check reads the current time, so this must run at request time and
  // never while Next prerenders a page shell. Pages render in parallel with their
  // layout, so every caller needs this, not just the layout.
  await connection();
  const user = await requireUser(path);
  if (isAdminEmail(user.email)) redirect(HOME.admin);
  const school = await mySchool(user.id, user.email);
  if (!school) {
    // A student who found the dashboard goes to their courses; someone new goes to creator setup.
    const courses = await db.enrollment.count({ where: { userId: user.id } });
    if (courses > 0) redirect("/learn");
    redirect((await db.affiliate.count({ where: { userId: user.id } })) > 0 ? "/learn/affiliate" : "/onboarding");
  }
  return { user, creator: school.creator, member: school.member };
}

// A dashboard page that belongs to one module: a team member without it is shown the no-access page.
export async function requireModule(key, path) {
  const who = await requireCreator(path);
  if (!hasModule(who.member, key)) redirect("/dashboard/no-access");
  return who;
}

// Payout details, withdrawing and the team page: the owner only.
export async function requireOwner(path) {
  const who = await requireCreator(path);
  if (who.member) redirect("/dashboard/no-access");
  return who;
}

export const NO_ACCESS = "You don't have access to this.";

// For server actions: the same checks, answering { error } instead of redirecting.
export async function creatorForAction(key) {
  const user = await sessionUser();
  if (!user || isAdminEmail(user.email)) return { error: "Please sign in again." };
  const school = await mySchool(user.id, user.email);
  if (!school) return { error: "Please sign in again." };
  if (key && !hasModule(school.member, key)) return { error: NO_ACCESS };
  return { user, creator: school.creator, member: school.member };
}

export async function ownerForAction() {
  const who = await creatorForAction();
  if (who.error) return who;
  return who.member ? { error: "Only the school's owner can do this." } : who;
}

// One lookup per request for "which school does this person run".
export const mySchool = cache((userId, email) => schoolFor(userId, email));

// For the student area: returns the user, or sends an admin or a creator to their own home.
export async function requireLearner(path = "/learn") {
  await connection();
  const user = await requireUser(path);
  if (isAdminEmail(user.email)) redirect(HOME.admin);
  if (await hasCreatorProfile(user.id, user.email)) redirect(HOME.creator);
  return user;
}

// An affiliate with no course: the student pages would all be empty for them.
export const isAffiliateOnly = cache(async (userId) => {
  const [courses, affiliations] = await Promise.all([
    db.enrollment.count({ where: { userId } }),
    db.affiliate.count({ where: { userId } }),
  ]);
  return courses === 0 && affiliations > 0;
});

// For the student pages (courses, community, certificates, achievements): like requireLearner, but
// an affiliate with no course goes to the affiliate page.
export async function requireStudent(path = "/learn") {
  const user = await requireLearner(path);
  if (await isAffiliateOnly(user.id)) redirect("/learn/affiliate");
  return user;
}

// For Server Components / actions: returns the DB user or redirects to login.
export async function requireUser(path = "/dashboard") {
  const user = await sessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  return user;
}

// A page, its layout and its metadata all ask who is signed in. React's cache() makes them share
// one answer for the request, so the session is checked with Supabase once, not once per caller.
const sessionUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? syncUser(user) : null;
});

// The owner of a school or someone on its team: they belong in the dashboard, not the student pages.
async function hasCreatorProfile(userId, email) {
  return Boolean(await mySchool(userId, email));
}
