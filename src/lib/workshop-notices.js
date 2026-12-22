import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site-url";
import { workshopRegistrants } from "@/lib/workshops";
import { recurrenceLabel, zonedDayLabel, zonedTime, zoneShortName } from "@/lib/workshop-meta";

// The workshop emails. Reminders and the follow-up are worked out from the sessions themselves; scheduled,
// rescheduled and cancelled are written down as a WorkshopNotice when the creator does it (the workshop may be
// gone by the time the email goes out). Everyone who can join is told: buyers of an offer the workshop is linked to.

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const REMINDERS = { WORKSHOP_REMIND_24H: 24 * HOUR, WORKSHOP_REMIND_30M: 30 * MIN, WORKSHOP_REMIND_15M: 15 * MIN };
const NOTICES = new Set(["WORKSHOP_SCHEDULED", "WORKSHOP_RECURRING", "WORKSHOP_RESCHEDULED", "WORKSHOP_CANCELLED"]);
const FOLLOWUP_WAIT = 15 * MIN; // after the session ends
const FOLLOWUP_FORGET = DAY; // a follow-up later than this is not sent
const NOTICE_FORGET = 7 * DAY; // a notice that waited this long is left alone

export const WORKSHOP_KINDS = new Set([...Object.keys(REMINDERS), ...NOTICES, "WORKSHOP_FOLLOWUP"]);

const firstName = (name, email) => String(name ?? "").trim().split(/\s+/)[0] || String(email ?? "").split("@")[0] || "there";

// "45 min", "1 hour", "1 hour 30 min"
export function durationLabel(totalMin) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const hours = h ? `${h} hour${h === 1 ? "" : "s"}` : "";
  const mins = m ? `${m} min` : "";
  return [hours, mins].filter(Boolean).join(" ") || "0 min";
}

// Writes down that something happened to a workshop, for the next run to email (or send on WhatsApp). Does nothing
// when the creator has that message switched off in both, and never for the demo school. Never throws: the workshop change matters more.
//   workshop: { title, timezone, durationMin, recurrence, offers: [{ offerId, excluded }] }
export async function queueWorkshopNotice({ creator, kind, workshop, startsAt, oldStartsAt = null, sessions = 1 }) {
  try {
    if (!NOTICES.has(kind) || creator.isDemo) return false;
    // On WhatsApp one event, "workshop creation", covers one-off and repeating workshops.
    const event = kind === "WORKSHOP_RECURRING" ? "WORKSHOP_SCHEDULED" : kind;
    const on =
      (await db.emailTemplate.findFirst({ where: { creatorId: creator.id, kind, enabled: true }, select: { kind: true } })) ??
      (await db.whatsappAutomation.findFirst({ where: { creatorId: creator.id, kind: event, enabled: true }, select: { kind: true } }));
    if (!on) return false;
    const offers = workshop.offers.map((o) => ({ offerId: o.offerId, excluded: Boolean(o.excluded) }));
    if (!offers.some((o) => !o.excluded)) return false;
    await db.workshopNotice.create({
      data: {
        creatorId: creator.id,
        kind,
        title: workshop.title,
        startsAt,
        oldStartsAt,
        timezone: workshop.timezone,
        durationMin: workshop.durationMin,
        sessions,
        recurrence: workshop.recurrence ?? undefined,
        offers,
      },
    });
    return true;
  } catch (error) {
    console.error("workshop notice not saved", kind, error?.message ?? error);
    return false;
  }
}

const loginLink = (email, next) => `${siteUrl()}/login?${new URLSearchParams({ next, email })}`;

function varsFor(w, person, creator, next) {
  const email = person.email;
  return {
    name: firstName(person.name, email),
    email,
    phone: person.phone ?? "",
    creator: creator.displayName,
    workshop: w.title,
    date: zonedDayLabel(w.startsAt, w.timezone),
    time: `${zonedTime(w.startsAt, w.timezone)} ${zoneShortName(w.startsAt, w.timezone)}`,
    duration: durationLabel(w.durationMin),
    schedule: w.recurrence ? recurrenceLabel(w.recurrence) : "",
    oldDate: w.oldStartsAt ? zonedDayLabel(w.oldStartsAt, w.timezone) : "",
    oldTime: w.oldStartsAt ? `${zonedTime(w.oldStartsAt, w.timezone)} ${zoneShortName(w.oldStartsAt, w.timezone)}` : "",
    link: loginLink(email, next),
  };
}

// What one switched-on workshop email wants to send now, as { key, to, vars } (one per person per session or notice).
// The caller leaves out people who opted out and emails already sent.
//   template.noticeKinds: the notices to read, when they are not just the template's own kind.
export async function workshopCandidates(template, now) {
  const { kind, creatorId, enabledAt, creator } = template;
  const since = enabledAt ?? now;
  const events = []; // { id, w: details, offers, next }

  if (REMINDERS[kind]) {
    const lead = REMINDERS[kind];
    // Sessions that start within `lead` from now, and whose reminder time came after the email was switched on.
    const lower = new Date(Math.max(now.getTime(), since.getTime() + lead));
    const occurrences = await db.workshopOccurrence.findMany({
      where: { workshop: { creatorId }, startsAt: { gt: lower, lte: new Date(now.getTime() + lead) } },
      orderBy: { startsAt: "asc" },
      take: 50,
      include: { workshop: { select: { title: true, timezone: true, durationMin: true, offers: { select: { offerId: true, excluded: true } } } } },
    });
    for (const o of occurrences) {
      const next = kind === "WORKSHOP_REMIND_15M" ? `/learn/workshops/join/${o.id}` : "/learn/workshops";
      events.push({ id: o.id, w: { ...o.workshop, startsAt: o.startsAt }, offers: o.workshop.offers, next });
    }
  } else if (kind === "WORKSHOP_FOLLOWUP") {
    const occurrences = await db.workshopOccurrence.findMany({
      where: {
        workshop: { creatorId },
        endsAt: { lte: new Date(now.getTime() - FOLLOWUP_WAIT), gte: new Date(Math.max(since.getTime(), now.getTime() - FOLLOWUP_FORGET)) },
      },
      orderBy: { endsAt: "asc" },
      take: 50,
      include: { workshop: { select: { title: true, timezone: true, durationMin: true, offers: { select: { offerId: true, excluded: true } } } } },
    });
    for (const o of occurrences) events.push({ id: o.id, w: { ...o.workshop, startsAt: o.startsAt }, offers: o.workshop.offers, next: "/learn/workshops?tab=completed" });
  } else {
    const notices = await db.workshopNotice.findMany({
      where: { creatorId, kind: { in: template.noticeKinds ?? [kind] }, createdAt: { gte: new Date(Math.max(since.getTime(), now.getTime() - NOTICE_FORGET)) } },
      orderBy: { createdAt: "asc" },
      take: 20,
    });
    for (const n of notices) events.push({ id: n.id, w: n, offers: Array.isArray(n.offers) ? n.offers : [], next: "/learn/workshops" });
  }

  const out = [];
  for (const event of events) {
    for (const person of await workshopRegistrants({ offers: event.offers })) {
      if (!person.email) continue;
      out.push({ key: `${event.id}:${person.id}`, to: person.email.toLowerCase(), vars: varsFor(event.w, person, creator, event.next) });
    }
  }
  return out;
}
