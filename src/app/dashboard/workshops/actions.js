"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { readImage, uploadPublicImage } from "@/lib/storage";
import {
  workshopRegistrants,
  buildSessions,
  cleanMeetingUrl,
  isTimezone,
  isZoomPlatform,
  joinState,
  parseRecurrence,
  PLATFORMS,
} from "@/lib/workshops";
import { decrypt, encrypt } from "@/lib/crypto";
import { toCsv } from "@/lib/csv";
import { queueWorkshopNotice } from "@/lib/workshop-notices";
import { checkZoom, createZoom, deleteZoom, updateZoom, zoomCredsFor, zoomHostUrl } from "@/lib/zoom";

const PATH = "/dashboard/workshops";

function readData(formData) {
  try {
    return JSON.parse(String(formData.get("data") ?? "{}"));
  } catch {
    return {};
  }
}

// Creates a workshop, or saves changes to one (data.id). formData: "data" (JSON, see the drawer), "thumbnail"
// (an image file) and "removeThumbnail" ("1").
export async function saveWorkshop(formData) {
  const { user, creator } = await requireModule("workshops", PATH);
  const v = readData(formData);
  const fieldErrors = {};

  const existing = v.id
    ? await db.workshop.findFirst({ where: { id: String(v.id), creatorId: creator.id }, include: { occurrences: { orderBy: { startsAt: "asc" }, take: 1 } } })
    : null;
  if (v.id && !existing) return { error: "This workshop no longer exists." };

  const title = String(v.title ?? "").trim();
  if (!title) fieldErrors.title = "Add a title";
  else if (title.length > 100) fieldErrors.title = "Use 100 characters or fewer";

  const description = String(v.description ?? "").trim().slice(0, 5000) || null;

  const platform = PLATFORMS.some((p) => p.value === v.platform) ? v.platform : "CUSTOM";
  const zoom = isZoomPlatform(platform);
  const creds = zoom || existing?.zoomId ? await zoomCredsFor(creator.id) : null;
  if (zoom && !creds) fieldErrors.platform = "Connect your Zoom account first (Settings > Zoom), or use a custom meeting link.";
  let meetingUrl = null;
  if (!zoom) {
    const link = cleanMeetingUrl(v.meetingUrl);
    if (link.error) fieldErrors.meetingUrl = link.error;
    else meetingUrl = link.value;
  }

  const timezone = isTimezone(v.timezone) ? v.timezone : null;
  if (!timezone) fieldErrors.timezone = "Choose a time zone";

  const date = String(v.date ?? "");
  const time = String(v.time ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fieldErrors.date = "Choose a date";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fieldErrors.time = "Choose a start time";

  const durationMin = (parseInt(v.hours, 10) || 0) * 60 + (parseInt(v.minutes, 10) || 0);
  if (!(durationMin >= 15 && durationMin <= 24 * 60)) fieldErrors.duration = "A session lasts from 15 minutes to 24 hours";

  const recurrence = parseRecurrence(v.recurrence);
  if (recurrence.error) fieldErrors.recurrence = recurrence.error;

  // Linked offers (who may join), excluded offers and the upsell, all from this creator.
  const mine = await db.offer.findMany({ where: { creatorId: creator.id, status: { not: "ARCHIVED" } }, select: { id: true } });
  const own = new Set(mine.map((o) => o.id));
  const pick = (list) => [...new Set((Array.isArray(list) ? list : []).map(String))].filter((id) => own.has(id));
  const offerIds = pick(v.offerIds);
  const excludedIds = pick(v.excludedOfferIds).filter((id) => !offerIds.includes(id));
  if (offerIds.length === 0) fieldErrors.offers = "Link at least one offer: its buyers can join";
  const upsellOfferId = v.upsellOfferId && own.has(String(v.upsellOfferId)) ? String(v.upsellOfferId) : null;

  let sessions = [];
  if (!Object.keys(fieldErrors).length) {
    sessions = buildSessions({ start: { date, time }, tz: timezone, durationMin, recurrence: recurrence.value });
    const startChanged = !existing || existing.startsAt.getTime() !== sessions[0].startsAt.getTime();
    if (startChanged && sessions[0].startsAt <= new Date()) fieldErrors.time = "Choose a start in the future";
  }

  const image = await readImage(formData.get("thumbnail"));
  if (image.error) fieldErrors.thumbnail = image.error;

  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  let thumbnailUrl;
  try {
    if (!image.empty) thumbnailUrl = await uploadPublicImage(user.id, image, "workshop");
    else if (formData.get("removeThumbnail") === "1") thumbnailUrl = null;
  } catch {
    return { error: "Could not upload the thumbnail. Please try again.", fieldErrors: { thumbnail: "Upload failed" } };
  }

  // The meeting itself: made (or changed) on Zoom, or the pasted link.
  const meeting = {
    platform,
    title,
    description,
    startsAt: sessions[0].startsAt,
    durationMin,
    timezone,
    recurring: Boolean(recurrence.value),
    waitingRoom: Boolean(v.waitingRoom),
    autoRecording: Boolean(v.autoRecording),
  };
  let zoomId = existing?.zoomId ?? null;
  try {
    if (existing?.zoomId && existing.platform !== platform) {
      if (creds) await deleteZoom(creds, existing.platform, existing.zoomId);
      zoomId = null;
    }
    if (zoom) {
      const recurringChanged = existing && Boolean(existing.recurrence) !== meeting.recurring;
      if (zoomId && !recurringChanged) {
        await updateZoom(creds, zoomId, meeting);
        meetingUrl = existing.meetingUrl;
      } else {
        if (zoomId) await deleteZoom(creds, platform, zoomId);
        const made = await createZoom(creds, meeting);
        zoomId = made.id;
        meetingUrl = made.joinUrl;
      }
    }
  } catch (error) {
    return { error: `Zoom refused the meeting: ${error.message}`, fieldErrors: { platform: "Zoom could not create the meeting" } };
  }

  const data = {
    title,
    description,
    platform,
    meetingUrl,
    zoomId: zoom ? zoomId : null,
    waitingRoom: zoom && Boolean(v.waitingRoom),
    autoRecording: zoom && Boolean(v.autoRecording),
    timezone,
    startsAt: sessions[0].startsAt,
    durationMin,
    recurrence: recurrence.value ?? undefined,
    upsellOfferId,
    ...(thumbnailUrl !== undefined ? { thumbnailUrl } : {}),
  };
  const links = [...offerIds.map((offerId) => ({ offerId, excluded: false })), ...excludedIds.map((offerId) => ({ offerId, excluded: true }))];
  const now = new Date();

  await db.$transaction(async (tx) => {
    let id = existing?.id;
    if (existing) {
      await tx.workshop.update({ where: { id }, data: { ...data, recurrence: recurrence.value ?? Prisma.DbNull } });
      await tx.workshopOffer.deleteMany({ where: { workshopId: id } });
      // Sessions already over stay as they were; the rest follow the new schedule.
      await tx.workshopOccurrence.deleteMany({ where: { workshopId: id, endsAt: { gt: now } } });
    } else {
      id = (await tx.workshop.create({ data: { creatorId: creator.id, ...data } })).id;
    }
    await tx.workshopOffer.createMany({ data: links.map((l) => ({ workshopId: id, ...l })) });
    const upcoming = sessions.filter((s) => s.endsAt > now);
    if (upcoming.length) await tx.workshopOccurrence.createMany({ data: upcoming.map((s) => ({ workshopId: id, ...s })) });
  });

  // Tell the people who can join: a new workshop, or one that moved (a change that is not the start time says nothing).
  const next = sessions.find((x) => x.endsAt > now);
  if (next) {
    const moved = existing && existing.startsAt.getTime() !== sessions[0].startsAt.getTime();
    const kind = !existing ? (recurrence.value ? "WORKSHOP_RECURRING" : "WORKSHOP_SCHEDULED") : moved ? "WORKSHOP_RESCHEDULED" : null;
    if (kind) {
      await queueWorkshopNotice({
        creator,
        kind,
        workshop: { title, timezone, durationMin, recurrence: recurrence.value, offers: links },
        startsAt: next.startsAt,
        oldStartsAt: moved ? existing.startsAt : null,
        sessions: sessions.filter((x) => x.endsAt > now).length,
      });
    }
  }

  revalidatePath(PATH);
  return { ok: true };
}

async function ownOccurrence(creatorId, occurrenceId) {
  return db.workshopOccurrence.findFirst({ where: { id: String(occurrenceId ?? ""), workshop: { creatorId } }, include: { workshop: true } });
}

// Deletes one session of a series. The last session takes the whole workshop with it.
export async function deleteOccurrence(occurrenceId) {
  const { creator } = await requireModule("workshops", PATH);
  const occ = await ownOccurrence(creator.id, occurrenceId);
  if (!occ) return { error: "This session no longer exists." };
  const left = await db.workshopOccurrence.count({ where: { workshopId: occ.workshopId } });
  if (left <= 1) return deleteWorkshop(occ.workshopId);
  await db.workshopOccurrence.delete({ where: { id: occ.id } });
  // A session that is already over is not "cancelled".
  if (occ.endsAt > new Date()) {
    const offers = await db.workshopOffer.findMany({ where: { workshopId: occ.workshopId }, select: { offerId: true, excluded: true } });
    await queueWorkshopNotice({ creator, kind: "WORKSHOP_CANCELLED", workshop: { ...occ.workshop, offers }, startsAt: occ.startsAt, sessions: 1 });
  }
  revalidatePath(PATH);
  return { ok: true };
}

// Deletes a workshop with every session, and its Zoom meeting.
export async function deleteWorkshop(workshopId) {
  const { creator } = await requireModule("workshops", PATH);
  const w = await db.workshop.findFirst({
    where: { id: String(workshopId ?? ""), creatorId: creator.id },
    include: { offers: { select: { offerId: true, excluded: true } }, occurrences: { where: { endsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } } },
  });
  if (!w) return { error: "This workshop no longer exists." };
  if (w.zoomId) {
    const creds = await zoomCredsFor(creator.id);
    if (creds) await deleteZoom(creds, w.platform, w.zoomId);
  }
  await db.workshop.delete({ where: { id: w.id } });
  if (w.occurrences.length) await queueWorkshopNotice({ creator, kind: "WORKSHOP_CANCELLED", workshop: w, startsAt: w.occurrences[0].startsAt, sessions: w.occurrences.length });
  revalidatePath(PATH);
  return { ok: true };
}

// The link the host starts the session with: a fresh Zoom start link, or the pasted meeting link.
export async function hostLink(occurrenceId) {
  const { creator } = await requireModule("workshops", PATH);
  const occ = await ownOccurrence(creator.id, occurrenceId);
  if (!occ) return { error: "This session no longer exists." };
  if (joinState(occ) === "ended") return { error: "This session has ended." };
  if (occ.workshop.zoomId && isZoomPlatform(occ.workshop.platform)) {
    const creds = await zoomCredsFor(creator.id);
    if (!creds) return { error: "Your Zoom account is no longer connected. Connect it again under Settings > Zoom." };
    try {
      return { ok: true, url: await zoomHostUrl(creds, occ.workshop.platform, occ.workshop.zoomId) };
    } catch (error) {
      return { error: `Could not get the host link from Zoom: ${error.message}` };
    }
  }
  return { ok: true, url: occ.workshop.meetingUrl };
}

// "Extend duration": makes a session that has not ended 15 or 30 minutes longer (and its Zoom meeting, when it
// is a one-off Zoom meeting; a recurring Zoom link has no fixed end).
export async function extendOccurrence(occurrenceId, minutes) {
  const { creator } = await requireModule("workshops", PATH);
  const add = Number(minutes);
  if (add !== 15 && add !== 30) return { error: "Extend by 15 or 30 minutes." };
  const occ = await ownOccurrence(creator.id, occurrenceId);
  if (!occ) return { error: "This session no longer exists." };
  if (joinState(occ) === "ended") return { error: "This session has already ended." };
  const endsAt = new Date(occ.endsAt.getTime() + add * 60000);
  const w = occ.workshop;
  if (w.zoomId && isZoomPlatform(w.platform) && !w.recurrence) {
    const creds = await zoomCredsFor(creator.id);
    if (creds) {
      try {
        await updateZoom(creds, w.zoomId, {
          platform: w.platform,
          title: w.title,
          description: w.description,
          startsAt: occ.startsAt,
          durationMin: Math.round((endsAt - occ.startsAt) / 60000),
          timezone: w.timezone,
          recurring: false,
          waitingRoom: w.waitingRoom,
          autoRecording: w.autoRecording,
        });
      } catch (error) {
        return { error: `Zoom refused the change: ${error.message}` };
      }
    }
  }
  await db.workshopOccurrence.update({ where: { id: occ.id }, data: { endsAt } });
  revalidatePath(PATH);
  return { ok: true };
}

// Everyone who may join, as a spreadsheet for "Export all registrants".
export async function exportRegistrants(workshopId) {
  const { creator } = await requireModule("workshops", PATH);
  const w = await db.workshop.findFirst({ where: { id: String(workshopId ?? ""), creatorId: creator.id }, include: { offers: true } });
  if (!w) return { error: "This workshop no longer exists." };
  const people = await workshopRegistrants(w);
  const day = (d) => new Date(d).toISOString().slice(0, 10);
  return { ok: true, csv: toCsv([["Name", "Email", "Phone", "Registered on"], ...people.map((p) => [p.name, p.email, p.phone, day(p.registeredAt)])]) };
}

// ---------------------------------------------------------------- the creator's own Zoom account

const ZOOM_PATH = "/dashboard/settings/zoom";

// Connects (or replaces) the creator's Zoom account: the keys are checked with Zoom before they are kept.
//   values: { accountId, clientId, clientSecret (blank = keep the saved one), hostEmail (optional) }
export async function connectZoom(values) {
  const { creator } = await requireModule("workshops", ZOOM_PATH);
  const saved = await db.zoomAccount.findUnique({ where: { creatorId: creator.id } });
  const clean = (v, max = 200) => String(v ?? "").trim().slice(0, max);
  const accountId = clean(values?.accountId);
  const clientId = clean(values?.clientId);
  const typedSecret = clean(values?.clientSecret, 500);
  const hostEmail = clean(values?.hostEmail).toLowerCase() || null;

  const fieldErrors = {};
  if (!accountId) fieldErrors.accountId = "Paste the Account ID";
  if (!clientId) fieldErrors.clientId = "Paste the Client ID";
  if (!typedSecret && !saved) fieldErrors.clientSecret = "Paste the Client Secret";
  if (hostEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hostEmail)) fieldErrors.hostEmail = "Enter a valid email, or leave it empty";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };

  const clientSecret = typedSecret || decrypt(saved.clientSecretEnc);
  let who;
  try {
    who = await checkZoom({ accountId, clientId, clientSecret, user: hostEmail || "me" });
  } catch (error) {
    return { error: `Zoom did not accept these details: ${error.message}` };
  }

  const data = { accountId, clientId, clientSecretEnc: encrypt(clientSecret), hostEmail, zoomEmail: who.email, zoomName: who.name };
  await db.zoomAccount.upsert({ where: { creatorId: creator.id }, create: { creatorId: creator.id, ...data }, update: data });
  revalidatePath(ZOOM_PATH);
  revalidatePath(PATH);
  return { ok: true, email: who.email };
}

// Forgets the creator's Zoom keys. Workshops already made on Zoom keep their links.
export async function disconnectZoom() {
  const { creator } = await requireModule("workshops", ZOOM_PATH);
  await db.zoomAccount.deleteMany({ where: { creatorId: creator.id } });
  revalidatePath(ZOOM_PATH);
  revalidatePath(PATH);
  return { ok: true };
}
