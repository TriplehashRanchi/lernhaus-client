import { db } from "@/lib/db";
import { isAdminEmail } from "@/lib/admin-emails";
import { isDemoEmail } from "@/lib/demo/constants";
import { nameSchema } from "@/lib/validation";

// Team access: a creator lets other people run their dashboard. Each member has the modules (parts of the
// dashboard) they may use; ["*"] is Admin, which is every module, including ones added later. Payout details,
// withdrawing money and managing the team stay with the owner whatever a member has.

export const ALL = "*";

export const MODULES = [
  { key: "offers", label: "Offers" },
  { key: "courses", label: "Courses" },
  { key: "storefront", label: "Storefront" },
  { key: "coupons", label: "Coupons" },
  { key: "workshops", label: "Workshops" },
  { key: "bookings", label: "Bookings" },
  { key: "certificates", label: "Certificates" },
  { key: "community", label: "Community" },
  { key: "automations", label: "Automations" },
  { key: "gamification", label: "Gamification" },
  { key: "affiliates", label: "Affiliates" },
  { key: "students", label: "Students" },
  { key: "leads", label: "Leads" },
  { key: "orders", label: "Orders" },
  { key: "earnings", label: "Earnings" },
];

const KEYS = new Set(MODULES.map((m) => m.key));

// The owner (member = null) can use everything.
export function hasModule(member, key) {
  if (!member) return true;
  return member.modules.includes(ALL) || member.modules.includes(key);
}

export const isAdminMember = (member) => Boolean(member?.modules.includes(ALL));

// What the dashboard's top bar knows about who is signed in. The owner shows as the school; a team member shows
// as themselves, with the modules they may use (null = all of them).
export function dashboardUser({ user, creator, member }) {
  return {
    id: user.id,
    email: user.email,
    name: member ? user.name || user.email : creator.displayName || user.name || user.email,
    avatarUrl: member ? user.avatarUrl : creator.avatarUrl,
    slug: creator.slug,
    role: user.role,
    allowed: member && !isAdminMember(member) ? member.modules : null,
    isOwner: !member,
    demo: creator.isDemo,
  };
}

export function normalEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

// Which school this person runs, and as what: { creator, member } with member = null for the owner, or null
// when they run none. The first time an invited person signs in, the invite is tied to their account.
export async function schoolFor(userId, email) {
  if (!userId) return null;
  const own = await db.creator.findUnique({ where: { userId } });
  if (own) return { creator: own, member: null };
  let member = await db.teamMember.findUnique({ where: { userId }, include: { creator: true } });
  if (!member && email) {
    const invite = await db.teamMember.findUnique({ where: { email: normalEmail(email) } });
    if (invite && !invite.userId) {
      member = await db.teamMember.update({
        where: { id: invite.id },
        data: { userId, joinedAt: new Date() },
        include: { creator: true },
      });
      // The name the coach gave them, unless they already have one of their own.
      if (invite.name) await db.user.updateMany({ where: { id: userId, OR: [{ name: null }, { name: "" }] }, data: { name: invite.name } });
    }
  }
  if (!member) return null;
  const { creator, ...rest } = member;
  return { creator, member: rest };
}

// The person's standing in a part of a school: "owner", "member" (a member who has that module), or null.
// By default the part is the community (chat, channels, posts and comments).
export async function staffRole(userId, creatorId, module = "community") {
  if (!userId || !creatorId) return null;
  const creator = await db.creator.findUnique({ where: { id: creatorId }, select: { userId: true } });
  if (!creator) return null;
  if (creator.userId === userId) return "owner";
  const member = await db.teamMember.findUnique({ where: { userId } });
  return member && member.creatorId === creatorId && hasModule(member, module) ? "member" : null;
}

// The members of a school who have signed in, as a set of user ids. Used to put the "Team" tag on what they write.
export async function teamUserIds(creatorId) {
  const members = await db.teamMember.findMany({ where: { creatorId, userId: { not: null } }, select: { userId: true } });
  return new Set(members.map((m) => m.userId));
}

// How a team member's name shows next to what they write: their own name, or the start of their email.
export function teamMemberName(user) {
  return user?.name?.trim() || String(user?.email ?? "").split("@")[0] || "Team";
}

function cleanModules(modules) {
  const list = [...new Set((Array.isArray(modules) ? modules : []).map(String))];
  if (list.includes(ALL)) return { ok: true, modules: [ALL] };
  if (!list.length) return { error: "Pick at least one module, or make them an Admin." };
  if (list.some((k) => !KEYS.has(k))) return { error: "Unknown module." };
  return { ok: true, modules: MODULES.map((m) => m.key).filter((k) => list.includes(k)) };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Sees only their own leads" only means something for a member who can use Leads and is not an Admin.
const ownLeads = (flag, modules) => Boolean(flag) && modules.includes("leads") && !modules.includes(ALL);

export async function addMember({ creatorId, ownerEmail, email, name, modules, ownLeadsOnly = false }) {
  const address = normalEmail(email);
  // The name is optional, but when given it must be a real one.
  const given = String(name ?? "").trim();
  const parsedName = given ? nameSchema.safeParse(given) : { success: true, data: null };
  if (!parsedName.success) return { error: parsedName.error.issues[0].message };
  if (!EMAIL.test(address) || address.length > 254) return { error: "Enter a valid email address." };
  if (address === normalEmail(ownerEmail)) return { error: "That's your own email." };
  if (isAdminEmail(address) || isDemoEmail(address)) return { error: "This email can't be added to a team." };
  const picked = cleanModules(modules);
  if (picked.error) return picked;
  const [user, taken] = await Promise.all([
    db.user.findUnique({ where: { email: address }, select: { id: true, creator: { select: { id: true } } } }),
    db.teamMember.findUnique({ where: { email: address }, select: { creatorId: true } }),
  ]);
  if (user?.creator) return { error: "This email already has its own school. They need a different email to join your team." };
  if (taken) return { error: taken.creatorId === creatorId ? "They're already on your team." : "This email is already on another school's team." };
  try {
    const member = await db.teamMember.create({ data: { creatorId, email: address, name: parsedName.data, modules: picked.modules, ownLeadsOnly: ownLeads(ownLeadsOnly, picked.modules) } });
    return { ok: true, member };
  } catch (e) {
    if (e?.code === "P2002") return { error: "This email is already on a team." };
    throw e;
  }
}

export async function updateMember({ creatorId, id, modules, ownLeadsOnly = false }) {
  const picked = cleanModules(modules);
  if (picked.error) return picked;
  const { count } = await db.teamMember.updateMany({ where: { id: String(id ?? ""), creatorId }, data: { modules: picked.modules, ownLeadsOnly: ownLeads(ownLeadsOnly, picked.modules) } });
  return count ? { ok: true } : { error: "That member is no longer on your team." };
}

export async function removeMember({ creatorId, id }) {
  const member = await db.teamMember.findFirst({ where: { id: String(id ?? ""), creatorId }, select: { userId: true } });
  const { count } = await db.teamMember.deleteMany({ where: { id: String(id ?? ""), creatorId } });
  // The leads given to them become unassigned again.
  if (count && member?.userId) await db.lead.updateMany({ where: { creatorId, assignedUserId: member.userId }, data: { assignedUserId: null } });
  return count ? { ok: true } : { error: "That member is no longer on your team." };
}

export function listMembers(creatorId) {
  return db.teamMember.findMany({
    where: { creatorId },
    orderBy: { invitedAt: "asc" },
    include: { user: { select: { name: true, avatarUrl: true } } },
  });
}
