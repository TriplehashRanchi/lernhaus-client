"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { assignLeads, bulkDelete, bulkStatus, deleteLead, leadAccess, leadsCsv, logCall, replaceLeadKey, setFollowUp, updateLead } from "@/lib/leads";

const PATH = "/dashboard/leads";
const NOT_ALLOWED = { error: "You do not have access to do that." };

// Who is asking and what they may do (see leadAccess): the owner and admins can do everything; a member who sees
// only their own leads works on those and cannot assign, delete, export or open the webhook address.
async function who() {
  const { creator, user, member } = await requireModule("leads", PATH);
  return { creator, user, ...leadAccess({ user, member }) };
}

const done = (result) => {
  if (result.ok) revalidatePath(PATH);
  return result;
};

export async function setLeadStatus(id, status) {
  const { creator, only } = await who();
  return done(await updateLead({ creatorId: creator.id, id, status: String(status), only }));
}

export async function saveLeadNotes(id, notes) {
  const { creator, only } = await who();
  return done(await updateLead({ creatorId: creator.id, id, notes: String(notes ?? ""), only }));
}

// A call the person at the keyboard made: { outcome, note, minutes, followUp }. followUp is "YYYY-MM-DDTHH:mm" (India time) or "".
export async function logLeadCall(id, form) {
  const { creator, user, only } = await who();
  const f = form && typeof form === "object" ? form : {};
  return done(
    await logCall({
      creatorId: creator.id,
      id,
      by: { userId: user.id, name: user.name || user.email },
      outcome: String(f.outcome ?? ""),
      note: String(f.note ?? ""),
      minutes: f.minutes ?? "",
      followUp: f.followUp ? String(f.followUp) : null,
      only,
    })
  );
}

export async function setLeadFollowUp(id, followUp) {
  const { creator, only } = await who();
  return done(await setFollowUp({ creatorId: creator.id, id, followUp: followUp ? String(followUp) : null, only }));
}

export async function removeLead(id) {
  const { creator, canManage } = await who();
  if (!canManage) return NOT_ALLOWED;
  return done(await deleteLead({ creatorId: creator.id, id }));
}

// selection is { ids: [...] } for ticked leads, or { filters: {...} } for every lead matching the page's filters.
// to is a person's user id, or null to take the leads back; evenly is a list of ids to share them among in turn.
export async function assignSelected(selection, { to = null, evenly } = {}) {
  const { creator, user, me, only, canAssign } = await who();
  if (!canAssign) return NOT_ALLOWED;
  return done(await assignLeads({ creatorId: creator.id, by: user.name || user.email, selection, to: to || null, evenly, me, only }));
}

export async function setStatusOfSelected(selection, status) {
  const { creator, me, only } = await who();
  return done(await bulkStatus({ creatorId: creator.id, selection, status: String(status), me, only }));
}

export async function removeSelected(selection) {
  const { creator, me, canManage } = await who();
  if (!canManage) return NOT_ALLOWED;
  return done(await bulkDelete({ creatorId: creator.id, selection, me }));
}

export async function newLeadAddress() {
  const { creator, canManage } = await who();
  if (!canManage) return NOT_ALLOWED;
  if (creator.isDemo) return { error: "The demo school cannot receive leads." };
  await replaceLeadKey(creator.id);
  return done({ ok: true });
}

export async function exportLeads() {
  const { creator, canManage } = await who();
  if (!canManage) return NOT_ALLOWED;
  return { ok: true, csv: await leadsCsv(creator.id) };
}
