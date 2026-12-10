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
  return (await db.creator.count()) === 0;
}
