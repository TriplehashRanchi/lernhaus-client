"use server";

import { revalidatePath } from "next/cache";
import { requireModule } from "@/lib/auth";
import { AUTOMATIONS } from "@/lib/automation-meta";
import { saveSettings, saveTemplate, sendTestEmail, setEnabled } from "@/lib/automations";
import { rateLimit, waitText } from "@/lib/rate-limit";
import { readImage, uploadPublicImage } from "@/lib/storage";

const PATH = "/dashboard/automations";

export async function saveEmailSettings(input) {
  const { creator } = await requireModule("automations", PATH);
  const res = await saveSettings(creator.id, input);
  if (res.ok) revalidatePath(PATH);
  return res;
}

export async function toggleAutomation(kind, enabled) {
  const { creator } = await requireModule("automations", PATH);
  const res = await setEnabled(creator.id, String(kind ?? ""), Boolean(enabled));
  if (res.ok) revalidatePath(PATH);
  return res;
}

export async function saveAutomation(kind, input) {
  const { creator } = await requireModule("automations", PATH);
  const key = String(kind ?? "");
  if (!Object.hasOwn(AUTOMATIONS, key)) return { error: "Unknown email." };
  const res = await saveTemplate(creator.id, key, input);
  if (res.ok) revalidatePath(PATH);
  return res;
}

export async function testAutomation(kind, input, to) {
  const { creator } = await requireModule("automations", PATH);
  const key = String(kind ?? "");
  if (!Object.hasOwn(AUTOMATIONS, key)) return { error: "Unknown email." };
  // Test emails go to any address, so only a few are allowed.
  const gate = await rateLimit({ key: `test-email:${creator.id}`, max: 5, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many test emails. Try again in ${waitText(gate.retryAfter)}.` };
  return sendTestEmail({ creator, kind: key, input, to });
}

// A picture inside an email, stored in the public image bucket.
export async function uploadEmailImage(formData) {
  const { user, creator } = await requireModule("automations", PATH);
  const image = await readImage(formData.get("image"));
  if (image.error) return { error: image.error };
  if (image.empty) return { error: "Choose an image." };
  const gate = await rateLimit({ key: `email-image:${creator.id}`, max: 40, windowSeconds: 60 * 60 });
  if (!gate.ok) return { error: `Too many uploads. Try again in ${waitText(gate.retryAfter)}.` };
  try {
    return { ok: true, url: await uploadPublicImage(user.id, image, "email") };
  } catch {
    return { error: "Could not upload the image. Please try again." };
  }
}
