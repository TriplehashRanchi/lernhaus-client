// Who the platform owner is: the emails listed in ADMIN_EMAILS (comma separated).
export function adminEmails() {
  return String(process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const isAdminEmail = (email) => adminEmails().includes(String(email ?? "").toLowerCase());
