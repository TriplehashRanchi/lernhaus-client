import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarClock, Video } from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { boughtOfferIds, JOIN_EARLY_MIN, workshopsForBuyer, zonedDayLabel, zonedTime, zoneShortName } from "@/lib/workshops";
import { EmptyState } from "@/components/empty-state";
import { JoinButton } from "@/components/workshops/join-button";
import Loading from "./loading";

export const metadata = { title: "Workshops" };

// The live sessions the student may join (they bought one of the workshop's offers), soonest first, grouped by day.
async function Workshops() {
  await connection(); // the session is per request
  const user = await requireStudent("/learn/workshops");
  const offerIds = await boughtOfferIds(user.id);
  const sessions = offerIds.length
    ? await db.workshopOccurrence.findMany({
        where: { endsAt: { gt: new Date() }, workshop: workshopsForBuyer(offerIds) },
        orderBy: { startsAt: "asc" },
        take: 50,
        include: {
          workshop: {
            include: {
              creator: { select: { displayName: true, slug: true } },
              upsellOffer: { select: { title: true, slug: true, status: true } },
            },
          },
        },
      })
    : [];
  const owned = new Set(offerIds);

  const groups = [];
  for (const s of sessions) {
    const tz = s.workshop.timezone;
    const day = zonedDayLabel(s.startsAt, tz);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(s);
    else groups.push({ day, items: [s] });
  }

  return (
    <div className="mx-auto max-w-5xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <div className="pb-4 sm:px-6 sm:pb-5 sm:pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">Workshops</h1>
        <p className="mt-1 text-sm text-muted-foreground">Live sessions from your courses. The join button opens {JOIN_EARLY_MIN} minutes before each session starts.</p>
      </div>

      {groups.length === 0 ? (
        <div className="border-border sm:border-t sm:p-6">
          <EmptyState icon={Video} title="No upcoming workshops" description="When a live session is scheduled for something you bought, it shows up here." />
        </div>
      ) : (
        <div className="space-y-5 border-border sm:border-t sm:p-6">
          {groups.map((g) => (
            <section key={g.day} aria-label={g.day} className="space-y-3">
              <h2 className="rounded-md bg-slate-100 px-4 py-2.5 text-[15px] font-medium text-slate-700">{g.day}</h2>
              {g.items.map((s) => {
                const w = s.workshop;
                const tz = w.timezone;
                const opens = new Date(s.startsAt.getTime() - JOIN_EARLY_MIN * 60000);
                const upsell = w.upsellOffer?.status === "PUBLISHED" && !owned.has(w.upsellOfferId) ? w.upsellOffer : null;
                return (
                  <article key={s.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-3 sm:flex-row">
                    {w.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={w.thumbnailUrl} alt="" className="aspect-video w-full rounded-xl object-cover sm:w-56" />
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:w-56">
                        <Video className="h-10 w-10" aria-hidden />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col px-1">
                      <h3 className="break-words text-lg font-semibold leading-snug">{w.title}</h3>
                      <p className="mt-0.5 text-sm text-muted-foreground">{w.creator.displayName}</p>
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-medium">
                        <CalendarClock className="h-4 w-4 text-slate-500" aria-hidden />
                        {zonedTime(s.startsAt, tz)} - {zonedTime(s.endsAt, tz)} {zoneShortName(s.startsAt, tz)}
                        {w.recurrence?.count > 1 && (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            · Session {s.number} of {w.recurrence.count}
                          </span>
                        )}
                      </p>
                      {w.description && <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-slate-600">{w.description}</p>}
                      {upsell && (
                        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm">
                          Recommended:{" "}
                          <a href={`/c/${w.creator.slug}/${upsell.slug}`} className="font-semibold text-brand-700 hover:underline">
                            {upsell.title}
                          </a>
                        </p>
                      )}
                      <div className="mt-auto pt-4">
                        <JoinButton id={s.id} startsAt={s.startsAt.toISOString()} endsAt={s.endsAt.toISOString()} opensAt={`${zonedTime(opens, tz)}${zonedDayLabel(opens, tz) === g.day ? "" : `, ${zonedDayLabel(opens, tz)}`}`} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Workshops />
    </Suspense>
  );
}
