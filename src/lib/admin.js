import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";

// The platform owner's screens. Access is by email address, listed in ADMIN_EMAILS (comma
// separated). Anyone else gets a plain "not found", so the pages do not even show they exist.
export function adminEmails() {
  return String(process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const isAdminEmail = (email) => adminEmails().includes(String(email ?? "").toLowerCase());

// For admin pages and every admin server action. Call it first, before reading or changing anything.
export async function requireAdmin(path = "/admin") {
  const user = await requireUser(path);
  if (!isAdminEmail(user.email)) notFound();
  return user;
}
