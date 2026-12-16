import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { checkChatFile, chatContentType } from "@/lib/chat-constants";
import { safeFileName } from "@/lib/lesson-files";
import { displayName } from "@/lib/lesson-attachments";

// Files attached to a lead. They are kept in the private bucket and opened through links that expire.

export const MAX_LEAD_FILES = 20;
export const leadFolder = (creatorId, leadId) => `leads/${creatorId}/${leadId}`;

// A lead this person may work on (a telecaller only has their own), or null.
async function mine({ creatorId, leadId, only = "" }) {
  return db.lead.findFirst({ where: { id: String(leadId ?? ""), creatorId, ...(only ? { assignedUserId: only } : {}) }, select: { id: true } });
}

// Step 1 of attaching: where the browser should upload to. Returns { path, contentType } or { error }.
export async function newLeadFilePath({ creatorId, leadId, only, name, size }) {
  if (!(await mine({ creatorId, leadId, only }))) return { error: "That lead is no longer there." };
  const problem = checkChatFile({ name, size });
  if (problem) return { error: problem };
  if ((await db.leadFile.count({ where: { leadId: String(leadId) } })) >= MAX_LEAD_FILES) return { error: `A lead can have up to ${MAX_LEAD_FILES} files.` };
  return { path: `${leadFolder(creatorId, leadId)}/${randomUUID().slice(0, 8)}-${safeFileName(name)}`, contentType: chatContentType(name) };
}

// Step 2: the upload is done (size is what storage holds), so record it. Returns { ok, file } or { error }.
export async function addLeadFile({ creatorId, leadId, only, path, name, size, byName = "" }) {
  if (!(await mine({ creatorId, leadId, only }))) return { error: "That lead is no longer there." };
  if (typeof path !== "string" || !path.startsWith(`${leadFolder(creatorId, leadId)}/`) || path.includes("..")) return { error: "That upload does not belong to this lead." };
  const problem = checkChatFile({ name, size });
  if (problem) return { error: problem };
  if ((await db.leadFile.count({ where: { leadId: String(leadId) } })) >= MAX_LEAD_FILES) return { error: `A lead can have up to ${MAX_LEAD_FILES} files.` };
  const file = await db.leadFile.create({ data: { leadId: String(leadId), creatorId, name: displayName(name), path, size, mime: chatContentType(name) ?? "", byName: String(byName).slice(0, 120) } });
  return { ok: true, file };
}

// Removes the record and returns the storage path to delete. { ok, path } or { error }.
export async function removeLeadFile({ creatorId, id }) {
  const file = await db.leadFile.findFirst({ where: { id: String(id ?? ""), creatorId } });
  if (!file) return { error: "That file is no longer there." };
  await db.leadFile.delete({ where: { id: file.id } });
  return { ok: true, path: file.path };
}

// Every stored path of these leads, for cleaning up storage before the leads are deleted.
export async function leadFilePaths(creatorId, leadIds) {
  if (!leadIds.length) return [];
  const rows = await db.leadFile.findMany({ where: { creatorId, leadId: { in: leadIds } }, select: { path: true } });
  return rows.map((r) => r.path);
}
