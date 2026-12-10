import { db } from "@/lib/db";
import { isAcademy, site } from "@/lib/site";
import { normalEmail } from "@/lib/team";

// An academy (white-label) has exactly one school. Only the customer's owner, named by
// ACADEMY_OWNER_EMAIL in the deployment's settings, may set it up, and only while it does not exist.
// Everyone else who signs up is a student. On the marketplace anyone may start a school.
export async function canCreateSchool(email) {
  if (!isAcademy()) return true;
  const owner = normalEmail(process.env.ACADEMY_OWNER_EMAIL);
  if (!owner || normalEmail(email) !== owner) return false;
  // A leftover demo school does not count: it is never the customer's.
  return (await db.creator.count({ where: { isDemo: false } })) === 0;
}

// The academy's owner, named in its deployment settings. On the marketplace nobody is.
export function isAcademyOwnerEmail(email) {
  const owner = normalEmail(process.env.ACADEMY_OWNER_EMAIL);
  return isAcademy() && Boolean(owner) && normalEmail(email) === owner;
}

// An academy's school needs no setup form: the customer folder already says its name, link and tagline.
// The owner's first sign-in creates it, owned by their account. Returns the school, or null for anyone
// who is not the academy's owner. Safe to call again: later calls return the same school.
export async function ensureAcademySchool(user) {
  if (!isAcademy()) return null;
  if (!(await canCreateSchool(user.email))) return db.creator.findUnique({ where: { userId: user.id } });
  try {
    const [creator] = await db.$transaction([
      db.creator.create({
        data: { userId: user.id, slug: site.school.slug, displayName: site.name, tagline: site.tagline || null },
      }),
      // Never downgrade an ADMIN.
      db.user.updateMany({ where: { id: user.id, role: "STUDENT" }, data: { role: "CREATOR" } }),
    ]);
    return creator;
  } catch (err) {
    // Two first visits at once: the other one made it.
    if (err?.code === "P2002") return db.creator.findUnique({ where: { userId: user.id } });
    throw err;
  }
}

// Whether the dashboard asks this person for payout details: only a marketplace school's owner. An academy
// is paid straight into its own gateway, and a team member never handles payouts.
export const asksForPayoutDetails = (member) => !member && !isAcademy();
