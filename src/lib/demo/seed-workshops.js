import { db } from "@/lib/db";
import { DEFAULT_TZ, buildSessions } from "@/lib/workshop-meta";
import { DAY, ago, istDay, mustFind } from "./seed-tools.js";

// The demo school's workshops, from content.workshops. Each is a custom meeting link (no Zoom account), with its
// sessions counted from the day of the reset, so some are coming up and one is already under way.
export async function seedWorkshops({ creatorId, content, catalog, now }) {
  const sample = content.workshops ?? [];
  if (!sample.length) return 0;
  const offers = new Map(catalog.offers.map((o) => [o.slug, o]));
  for (const w of sample) {
    const first = istDay(new Date(now.getTime() + w.startsInDays * DAY));
    const sessions = buildSessions({ start: { date: first, time: w.time }, tz: DEFAULT_TZ, durationMin: w.durationMin, recurrence: w.recurrence });
    const recurrence = w.recurrence ? { frequency: w.recurrence.frequency, interval: w.recurrence.interval, count: w.recurrence.count } : null;
    const workshop = await db.workshop.create({
      data: {
        creatorId,
        title: w.title,
        description: w.description,
        platform: "CUSTOM",
        meetingUrl: w.meetingUrl,
        timezone: DEFAULT_TZ,
        startsAt: sessions[0].startsAt,
        durationMin: w.durationMin,
        recurrence: recurrence ?? undefined,
        upsellOfferId: w.upsell ? mustFind(offers, w.upsell, "offer").id : null,
        createdAt: ago(now, 10 * DAY),
      },
    });
    await db.workshopOffer.createMany({ data: w.offers.map((slug) => ({ workshopId: workshop.id, offerId: mustFind(offers, slug, "offer").id, excluded: false })) });
    await db.workshopOccurrence.createMany({ data: sessions.map((s) => ({ workshopId: workshop.id, number: s.number, startsAt: s.startsAt, endsAt: s.endsAt })) });
  }
  return sample.length;
}
