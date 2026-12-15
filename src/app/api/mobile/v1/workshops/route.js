import { db } from "@/lib/db";
import { json, mobileUser } from "@/lib/mobile-api";
import { boughtOfferIds, joinState, workshopsForBuyer, zonedDayLabel, zonedTime, zoneShortName } from "@/lib/workshops";

// GET: the live sessions the student may join (they bought one of the workshop's offers), soonest first, like the
// website's Workshops page. The meeting link is sent only while a session is open for joining. Returns { sessions }.
// With ?tab=completed: the sessions that are over instead, latest first (and no meeting link).
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const completed = new URL(request.url).searchParams.get("tab") === "completed";
  const offerIds = await boughtOfferIds(who.user.id);
  if (offerIds.length === 0) return json({ sessions: [] });
  const rows = await db.workshopOccurrence.findMany({
    where: { endsAt: completed ? { lte: new Date() } : { gt: new Date() }, workshop: workshopsForBuyer(offerIds) },
    orderBy: { startsAt: completed ? "desc" : "asc" },
    take: 50,
    include: { workshop: { select: { title: true, description: true, thumbnailUrl: true, meetingUrl: true, timezone: true, creator: { select: { displayName: true } } } } },
  });
  const sessions = rows.map(({ id, startsAt, endsAt, workshop: w }) => ({
    id,
    title: w.title,
    description: w.description,
    thumbnailUrl: w.thumbnailUrl,
    coach: w.creator.displayName,
    day: zonedDayLabel(startsAt, w.timezone),
    time: `${zonedTime(startsAt, w.timezone)} - ${zonedTime(endsAt, w.timezone)} ${zoneShortName(startsAt, w.timezone)}`,
    joinUrl: !completed && joinState({ startsAt, endsAt }) === "open" ? w.meetingUrl : null,
  }));
  return json({ sessions });
}
