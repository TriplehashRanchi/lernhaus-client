"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { assignLeads, bulkDelete, bulkStatus, deleteLead, importLeads, leadAccess, leadsCsv, logCall, replaceLeadKey, setFollowUp, tagLeads, untagLeads, updateLead } from "@/lib/leads";
import { MAX_BYTES, readTable, tableToLeads } from "@/lib/lead-import";
import { addLeadFile, newLeadFilePath, removeLeadFile } from "@/lib/lead-files";
import { deletePrivate, headPrivate, signedUploadUrl } from "@/lib/r2";
import { rateLimit, waitText } from "@/lib/rate-limit";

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
  const { creator, canDelete } = await who();
  if (!canDelete) return NOT_ALLOWED;
  const res = await deleteLead({ creatorId: creator.id, id });
  if (res.paths?.length) await deletePrivate(res.paths);
  return done(res);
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

// Tags: anyone who can open the lead may add or remove them (a member who sees only their own leads, on those).
// selection is { ids: [...] } or { filters: {...} }, as for the other bulk actions.
export async function addTags(selection, tags) {
  const { creator, me, only } = await who();
  return done(await tagLeads({ creatorId: creator.id, selection, tags, me, only }));
}

export async function removeTag(selection, tag) {
  const { creator, me, only } = await who();
  return done(await untagLeads({ creatorId: creator.id, selection, tag: String(tag ?? ""), me, only }));
}

export async function removeSelected(selection) {
  const { creator, me, canDelete } = await who();
  if (!canDelete) return NOT_ALLOWED;
  const res = await bulkDelete({ creatorId: creator.id, selection, me });
  if (res.paths?.length) await deletePrivate(res.paths);
  return done(res);
}

export async function newLeadAddress() {
  const { creator, canManage } = await who();
  if (!canManage) return NOT_ALLOWED;
  if (creator.isDemo) return { error: "The demo school cannot receive leads." };
  await replaceLeadKey(creator.id);
  return done({ ok: true });
}

// filters: what the page is filtered by (search, status, tag, dates, list, assigned to); only the leads matching it are exported.
export async function exportLeads(filters = {}) {
  const { creator, me, only, canManage } = await who();
  if (!canManage) return NOT_ALLOWED;
  const clean = Object.fromEntries(Object.entries(filters && typeof filters === "object" ? filters : {}).map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  return { ok: true, csv: await leadsCsv(creator.id, only, { filters: clean, me }) };
}

// Adding many leads from a .csv or .xlsx file. FormData: file. Only the owner and admins (who may assign). Returns { ok, added, duplicates, invalid, problems }.
export async function importLeadsFile(formData) {
  const { creator, canAssign } = await who();
  if (!canAssign) return NOT_ALLOWED;
  if (creator.isDemo) return { error: "The demo school cannot receive leads." };
  const gate = await rateLimit({ key: `lead-import:${creator.id}`, max: 20, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Try again in ${waitText(gate.retryAfter)}.` };
  const file = formData.get("file");
  if (!file || typeof file === "string" || !file.size) return { error: "Choose a file to upload." };
  if (file.size > MAX_BYTES) return { error: "That file is too large. Keep it under 4 MB, or upload it in parts." };
  const table = await readTable(Buffer.from(await file.arrayBuffer()), file.name);
  if (table.error) return table;
  const parsed = tableToLeads(table.rows);
  if (parsed.error) return parsed;
  return done(await importLeads({ creatorId: creator.id, items: parsed.items }));
}

// ---------------------------------------------------------------- files on a lead

// Step 1: a one-file upload address (the file goes straight to storage). Anyone who can open the lead may add files.
export async function createLeadFileUpload(leadId, { name, size } = {}) {
  const { creator, user, only } = await who();
  if (creator.isDemo) return { error: "The demo school can't take uploads." };
  const gate = await rateLimit({ key: `lead-file:${user.id}`, max: 60, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Try again in ${waitText(gate.retryAfter)}.` };
  const target = await newLeadFilePath({ creatorId: creator.id, leadId, only, name, size });
  if (target.error) return target;
  try {
    return { ok: true, path: target.path, contentType: target.contentType, uploadUrl: await signedUploadUrl(target.path, target.contentType) };
  } catch (e) {
    console.error("lead file upload address failed", e.message);
    return { error: "Could not start the upload. Please try again." };
  }
}

// Step 2: the file is uploaded, so attach it. The size is read from storage, not from the browser.
export async function attachLeadFile(leadId, { path, name } = {}) {
  const { creator, user, only } = await who();
  let object = null;
  try {
    object = await headPrivate(String(path ?? ""));
  } catch (e) {
    console.error("headPrivate failed", e.message);
  }
  if (!object) return { error: "The upload did not finish. Please try again." };
  const res = await addLeadFile({ creatorId: creator.id, leadId, only, path: String(path ?? ""), name: String(name ?? ""), size: object.size, byName: user.name || user.email });
  if (!res.ok) {
    await deletePrivate([String(path ?? "")]);
    return res;
  }
  return done({ ok: true });
}

// Only the owner and admins remove a file.
export async function deleteLeadFile(id) {
  const { creator, canDelete } = await who();
  if (!canDelete) return NOT_ALLOWED;
  const res = await removeLeadFile({ creatorId: creator.id, id });
  if (res.ok) await deletePrivate([res.path]);
  return done({ ok: res.ok, error: res.error });
}
