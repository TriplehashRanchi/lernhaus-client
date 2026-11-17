import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { nameSchema, phoneSchema } from "@/lib/validation";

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

// For the dashboard: returns { user, creator } or redirects to login / onboarding.
export async function requireCreator(path = "/dashboard") {
  // The session check reads the current time, so this must run at request time and
  // never while Next prerenders a page shell. Pages render in parallel with their
  // layout, so every caller needs this, not just the layout.
  await connection();
  const user = await requireUser(path);
  const creator = await db.creator.findUnique({ where: { userId: user.id } });
  if (!creator) {
    // A student who found the dashboard goes to their courses; someone new goes to creator setup.
    const courses = await db.enrollment.count({ where: { userId: user.id } });
    redirect(courses > 0 ? "/learn" : "/onboarding");
  }
  return { user, creator };
}

// For Server Components / actions: returns the DB user or redirects to login.
export async function requireUser(path = "/dashboard") {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  return syncUser(user);
}
