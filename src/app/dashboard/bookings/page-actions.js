"use server";

import { revalidatePath } from "next/cache";
import { hashcal, HashcalError } from "@/lib/hashcal";
import { isId, withHashcal } from "@/lib/hashcal-guard";
import { DURATIONS, fromWeek, hasChoices, LOCATIONS, PAGES_PATH as PATH, pagePayload, QUESTION_TYPES, toWeek, weekError } from "@/lib/hashcal-meta";

const PAGES = "/api/v1/booking-pages";
const GONE = { error: "This booking page no longer exists." };

const invalid = (fieldErrors) => ({ error: Object.values(fieldErrors)[0], fieldErrors });

// Checks what the form sends. `isNew` also needs a link and at least one time window.
function check(values, isNew) {
  const errors = {};
  const title = String(values.title ?? "").trim();
  if (!title) errors.title = "Add a title";
  if (isNew && !/^[a-z0-9-]+$/.test(values.slug ?? "")) errors.slug = "Use small letters, numbers and dashes";
  if (!DURATIONS.includes(Number(values.duration))) errors.duration = "Choose how long it lasts";
  if (!LOCATIONS.some((l) => l.value === values.locationType)) errors.locationType = "Choose where it happens";
  for (const [field, min] of [["bufferTime", 0], ["minNotice", 0], ["maxDays", 1]]) {
    if (values[field] === undefined) continue;
    const n = Number(values[field]);
    if (!Number.isInteger(n) || n < min) errors[field] = `Enter a whole number, ${min} or more`;
  }
  if (values.redirectUrl && !/^https?:\/\/\S+$/.test(values.redirectUrl)) errors.redirectUrl = "Start the link with https://";
  const rows = values.availability;
  if (rows) {
    const problem = weekError(toWeek(rows));
    if (problem) errors.availability = problem;
  }
  if (isNew && !rows?.length) errors.availability = "Add at least one time window.";
  return errors;
}

async function zoomMissing(key) {
  const me = await hashcal("GET", "/api/v1/integration/me", { key });
  return me.zoomConnected ? null : invalid({ locationType: "Connect Zoom in HashCal first." });
}

export async function createPage(values = {}) {
  return withHashcal(PATH, async (key) => {
    const errors = check(values, true);
    if (Object.keys(errors).length) return invalid(errors);
    if (values.locationType === "zoom") {
      const refused = await zoomMissing(key);
      if (refused) return refused;
    }
    try {
      const { bookingPage } = await hashcal("POST", PAGES, { key, body: { ...pagePayload(values), availability: fromWeek(toWeek(values.availability)) } });
      revalidatePath(PATH);
      return { ok: true, id: bookingPage.id };
    } catch (error) {
      if (error instanceof HashcalError && error.status === 409) return invalid({ slug: error.message });
      throw error;
    }
  });
}

export async function updatePage(id, values = {}, original = {}) {
  return withHashcal(PATH, async (key) => {
    if (!isId(id)) return GONE;
    const errors = check(values, false);
    if (Object.keys(errors).length) return invalid(errors);
    if (values.locationType === "zoom" && original.locationType !== "zoom") {
      const refused = await zoomMissing(key);
      if (refused) return refused;
    }
    const body = pagePayload(values, original);
    delete body.slug; // a page's link is set when it is made
    await hashcal("PATCH", `${PAGES}/${id}`, { key, body });
    if (values.availability) await hashcal("PUT", `${PAGES}/${id}/availability`, { key, body: { availability: fromWeek(toWeek(values.availability)) } });
    revalidatePath(PATH);
    return { ok: true };
  });
}

async function onPage(id, method, path, body) {
  return withHashcal(PATH, async (key) => {
    if (!isId(id)) return GONE;
    await hashcal(method, `${PAGES}/${id}${path}`, { key, body });
    revalidatePath(PATH);
    return { ok: true };
  });
}

export async function setPageActive(id, active) {
  return onPage(id, "PATCH", "", { active: Boolean(active) });
}

export async function deletePage(id) {
  return onPage(id, "DELETE", "");
}

function question(q = {}) {
  const label = String(q.label ?? "").trim();
  if (!label) return { error: "Write the question." };
  if (!QUESTION_TYPES.some((t) => t.value === q.type)) return { error: "Choose the kind of answer." };
  const options = hasChoices(q.type) ? (q.options ?? []).map((o) => String(o).trim()).filter(Boolean) : null;
  if (options && !options.length) return { error: "Add at least one choice." };
  return { body: { label, type: q.type, required: Boolean(q.required), options } };
}

export async function addQuestion(pageId, q) {
  const { body, error } = question(q);
  return error ? { error } : onPage(pageId, "POST", "/questions", body);
}

export async function updateQuestion(pageId, questionId, q) {
  const { body, error } = question(q);
  if (error) return { error };
  if (!isId(questionId)) return { error: "This question no longer exists." };
  return onPage(pageId, "PATCH", `/questions/${questionId}`, body);
}

export async function removeQuestion(pageId, questionId) {
  if (!isId(questionId)) return { error: "This question no longer exists." };
  return onPage(pageId, "DELETE", `/questions/${questionId}`);
}
