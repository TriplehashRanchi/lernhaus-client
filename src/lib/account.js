import { db } from "@/lib/db";
import { isAdminEmail } from "@/lib/admin-emails";
import { isDemoEmail } from "@/lib/demo/constants";
import { schoolFor } from "@/lib/team";

// A student deleting their own account, which the app stores require. What goes: the person and everything that is
// theirs (course access, progress, quiz attempts, certificates, points and badges, comments, likes, questions, chat
// messages and conversations, reports and blocks). What stays: their orders (name, e-mail, phone and amount), because
// the school needs them for its earnings, payouts and taxes; they lose the link to the account.
//
// Refused for people whose account holds someone else's records: a school's owner or team member, a platform admin,
// the shared demo accounts, and affiliates (deleting one would also delete the coach's record of their sales and of
// what was paid to them).

export const CONFIRM_WORD = "DELETE";

// Why this account cannot be deleted by its owner, or null when it can.
export async function deleteBlocker(user) {
  if (isAdminEmail(user.email)) return "An admin account cannot be deleted here.";
  if (isDemoEmail(user.email)) return "The demo account cannot be deleted.";
  if (await schoolFor(user.id, user.email)) return "This account runs a school. Please contact support to close it.";
  if (await db.affiliate.count({ where: { userId: user.id } })) {
    return "This account holds a coach's affiliate records (your sales and payments), so it can't be deleted here. Please contact the coach or support to close it.";
  }
  return null;
}

// Deletes the person's data. Returns { ok, removedPaths } (the chat files they sent, for the caller to delete from
// storage) or { error }. The sign-in itself is removed by the caller (deleteSignIn), after this has worked.
export async function deleteAccountData(user, confirm) {
  if (String(confirm ?? "").trim().toUpperCase() !== CONFIRM_WORD) return { error: `Type ${CONFIRM_WORD} to confirm.` };
  const blocker = await deleteBlocker(user);
  if (blocker) return { error: blocker };
  // The files they sent anywhere, and every file in their direct chats with coaches (those chats go with them).
  const files = await db.chatMessage.findMany({
    where: { attachmentPath: { not: null }, OR: [{ userId: user.id }, { conversation: { studentId: user.id } }] },
    select: { attachmentPath: true },
  });
  // Orders are kept and unlinked (their foreign key sets the account to empty); everything else of theirs goes with them.
  await db.user.delete({ where: { id: user.id } });
  return { ok: true, removedPaths: [...new Set(files.map((f) => f.attachmentPath))] };
}

// Removes the Supabase sign-in, which also ends every session on every device. Failing here is logged, not shown: the
// data is already gone, and signing in again would only start a new, empty account.
export async function deleteSignIn(userId, admin) {
  try {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw error;
    return true;
  } catch (error) {
    console.error("account deletion: removing the sign-in failed", error?.message);
    return false;
  }
}
