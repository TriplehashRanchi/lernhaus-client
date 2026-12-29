"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { teamInviteEmail } from "@/lib/email-templates";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { addMember, removeMember, updateMember } from "@/lib/team";

// Settings → Team. Only the owner manages the team; lib/team.js checks the emails and modules.

const PATH = "/dashboard/settings/team";
const DEMO = "The demo school can't add team members.";

export async function inviteTeamMember({ email, name, modules, ownLeadsOnly } = {}) {
  const { user, creator } = await requireOwner(PATH);
  if (creator.isDemo) return { error: DEMO };
  const gate = await rateLimit({ key: `team:${creator.id}`, max: 30, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many invites. Try again in ${waitText(gate.retryAfter)}.` };
  const res = await addMember({ creatorId: creator.id, ownerEmail: user.email, email, name, modules, ownLeadsOnly });
  if (!res.ok) return res;
  const mail = teamInviteEmail({ schoolName: creator.displayName, loginUrl: `${siteUrl()}/login?next=/dashboard` });
  const sent = await sendEmail({ to: res.member.email, ...mail, creatorId: creator.id });
  revalidatePath(PATH);
  return { ok: true, emailed: sent.ok };
}

export async function changeTeamMember({ id, modules, ownLeadsOnly } = {}) {
  const { creator } = await requireOwner(PATH);
  const res = await updateMember({ creatorId: creator.id, id, modules, ownLeadsOnly });
  if (res.ok) revalidatePath(PATH);
  return res;
}

export async function removeTeamMember(id) {
  const { creator } = await requireOwner(PATH);
  const res = await removeMember({ creatorId: creator.id, id });
  if (res.ok) revalidatePath(PATH);
  return res;
}
