import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-emails";

export { adminEmails, isAdminEmail } from "@/lib/admin-emails";

// The platform owner's screens. Anyone who is not an admin gets a plain "not found", so the pages do
// not even show they exist.
// For admin pages and every admin server action. Call it first, before reading or changing anything.
export async function requireAdmin(path = "/admin") {
  // The session check reads the current time, so it must run at request time and never while Next
  // prerenders a page. Pages render in parallel with their layout, so every admin page needs this.
  await connection();
  const user = await requireUser(path);
  if (!isAdminEmail(user.email)) notFound();
  return user;
}
