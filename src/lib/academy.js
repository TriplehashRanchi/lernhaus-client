import { db } from "@/lib/db";
import { isAcademy } from "@/lib/site";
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

// Whether the dashboard asks this person for payout details: only a marketplace school's owner. An academy
// is paid straight into its own gateway, and a team member never handles payouts.
export const asksForPayoutDetails = (member) => !member && !isAcademy();
