"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { deleteLead, leadsCsv, replaceLeadKey, updateLead } from "@/lib/leads";

const PATH = "/dashboard/leads";
const school = async () => (await requireModule("leads", PATH)).creator;

const done = (result) => {
  if (result.ok) revalidatePath(PATH);
  return result;
};

export async function setLeadStatus(id, status) {
  const creator = await school();
  return done(await updateLead({ creatorId: creator.id, id, status: String(status) }));
}

export async function saveLeadNotes(id, notes) {
  const creator = await school();
  return done(await updateLead({ creatorId: creator.id, id, notes: String(notes ?? "") }));
}

export async function removeLead(id) {
  const creator = await school();
  return done(await deleteLead({ creatorId: creator.id, id }));
}

export async function newLeadAddress() {
  const creator = await school();
  if (creator.isDemo) return { error: "The demo school cannot receive leads." };
  await replaceLeadKey(creator.id);
  return done({ ok: true });
}

export async function exportLeads() {
  const creator = await school();
  return { ok: true, csv: await leadsCsv(creator.id) };
}
