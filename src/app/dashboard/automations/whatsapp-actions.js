"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { EngazoError } from "@/lib/engazo";
import { siteUrl } from "@/lib/site-url";
import { chooseWhatsappTemplate, createWhatsappTemplate, saveWhatsappProfile, setWhatsappEnabled, startConnect, syncWhatsapp, whatsappOn } from "@/lib/whatsapp";

const BASE = "/dashboard/automations/whatsapp";
const ACCOUNT = `${BASE}/account`;
const TEMPLATES = `${BASE}/templates`;
const EVENTS = `${BASE}/events`;

function refresh() {
  revalidatePath(BASE, "layout");
  revalidatePath("/dashboard/settings");
}

// What went wrong at Engazo, in words for the school's owner.
function problem(error) {
  console.error("whatsapp action failed", error?.code ?? error?.message ?? error);
  if (error instanceof EngazoError) {
    if (error.code === "workspace_limit") return "WhatsApp can't be connected for more schools right now. Please contact support.";
    if (error.code === "account_suspended") return "WhatsApp is paused for this account. Please contact support.";
    if (error.status === 0 || error.status >= 500) return "WhatsApp did not answer. Please try again in a moment.";
  }
  return "Something went wrong with WhatsApp. Please try again.";
}

// demoOk: the demo school may do this (it only changes its own sample rows, and the demo never sends anything).
async function owner(path, { demoOk = false } = {}) {
  const { creator } = await requireModule("automations", path);
  if (creator.isDemo) return demoOk ? { creator } : { error: "This is the demo school, so WhatsApp can't be changed here. Sign up to connect your own number." };
  if (!whatsappOn()) return { error: "WhatsApp is not available yet." };
  return { creator };
}

// "Connect WhatsApp": { connected: true } when a number is already there, or { url } to open in the popup.
export async function getConnectUrl() {
  const { creator, error } = await owner(ACCOUNT);
  if (error) return { error };
  const back = `${siteUrl()}${ACCOUNT}`;
  try {
    const res = await startConnect(creator, back);
    refresh();
    return res;
  } catch (e) {
    // Engazo only sends people back to an https address, so a real number can't be connected from a laptop.
    if (e instanceof EngazoError && e.code === "invalid_request" && !back.startsWith("https://")) return { error: "A number can only be connected on the live site (it needs an https address)." };
    return { error: problem(e) };
  }
}

// "Refresh" and "Sync": asks Engazo again for the number and the state of the templates.
export async function refreshWhatsapp() {
  const { creator, error } = await owner(ACCOUNT);
  if (error) return { error };
  try {
    await syncWhatsapp(creator.id);
    refresh();
    return { ok: true };
  } catch (e) {
    return { error: problem(e) };
  }
}

// "Send for approval": a new template goes to WhatsApp's reviewers.
export async function sendTemplateForApproval(input) {
  const { creator, error } = await owner(TEMPLATES);
  if (error) return { error };
  try {
    const res = await createWhatsappTemplate(creator.id, input);
    if (res.ok) refresh();
    return res;
  } catch (e) {
    return { error: problem(e) };
  }
}

// "Choose your template": the template an event sends.
// variableMap: for a template made in WhatsApp Manager, which detail fills each blank.
export async function chooseTemplate(kind, templateId, variableMap) {
  const { creator, error } = await owner(EVENTS, { demoOk: true });
  if (error) return { error };
  const res = await chooseWhatsappTemplate(creator.id, String(kind ?? ""), templateId, variableMap);
  if (res.ok) refresh();
  return res;
}

export async function toggleWhatsapp(kind, enabled) {
  const { creator, error } = await owner(EVENTS, { demoOk: true });
  if (error) return { error };
  const res = await setWhatsappEnabled(creator.id, String(kind ?? ""), Boolean(enabled));
  if (res.ok) refresh();
  return res;
}

// "Save" on the WhatsApp profile: the details, and the address of a picture uploaded just before (if it changed).
export async function saveProfile(input, picture) {
  const { creator, error } = await owner(ACCOUNT);
  if (error) return { error };
  try {
    const res = await saveWhatsappProfile(creator.id, input, picture);
    if (res.ok) refresh();
    return res;
  } catch (e) {
    return { error: problem(e) };
  }
}
