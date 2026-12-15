import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarClock, CheckCircle2, Video } from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { boughtOfferIds, JOIN_EARLY_MIN, workshopsForBuyer, zonedDayLabel, zonedTime, zonedToUtc, zoneShortName } from "@/lib/workshops";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/empty-state";
import { JoinButton } from "@/components/workshops/join-button";
import { StudentDateFilter } from "@/components/workshops/student-date-filter";
import Loading from "./loading";

export const metadata = { title: "Workshops" };

const one = (v) => (typeof v === "string" ? v : "");
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
// The start of a day (India time, like the creator's page), `add` days later.
const dayStart = (v, add = 0) => {
  const [y, m, d] = v.split("-").map(Number);
  return zonedToUtc({ y, m, d: d + add, h: 0, min: 0 }, "Asia/Kolkata");
};

// The live sessions the student may join (they bought one of the workshop's offers), grouped by day: the ones to come
// soonest first, or with ?tab=completed the ones that are over, latest first.
async function Workshops({ searchParams }) {
  await connection(); // the session is per request
  const sp = (await searchParams) ?? {};
  const completed = sp.tab === "completed";
  const from = isDay(one(sp.from)) ? one(sp.from) : "";
  const to = isDay(one(sp.to)) ? one(sp.to) : "";
  const user = await requireStudent("/learn/workshops");
  const offerIds = await boughtOfferIds(user.id);
  const sessions = offerIds.length
    ? await db.workshopOccurrence.findMany({
        where: {
          endsAt: completed ? { lte: new Date() } : { gt: new Date() },
          ...(from || to ? { startsAt: { ...(from ? { gte: dayStart(from) } : {}), ...(to ? { lt: dayStart(to, 1) } : {}) } } : {}),
          workshop: workshopsForBuyer(offerIds),
        },
        orderBy: { startsAt: completed ? "desc" : "asc" },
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
    <div className="mx-auto max-w-7xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <div className="sm:px-6 sm:pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">Workshops</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {completed ? "Live sessions from your courses that are over." : `Live sessions from your courses. The join button opens ${JOIN_EARLY_MIN} minutes before each session starts.`}
        </p>
        <nav aria-label="Workshop lists" className="mt-4 flex gap-6 border-b border-border">
          {[
            { href: "/learn/workshops", label: "Upcoming", on: !completed },
            { href: "/learn/workshops?tab=completed", label: "Completed", on: completed },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.href}
              aria-current={t.on ? "page" : undefined}
              className={cn("-mb-px border-b-2 px-1 pb-3 text-base font-medium transition", t.on ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-foreground")}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
      <StudentDateFilter tab={completed ? "completed" : "upcoming"} from={from} to={to} />

      {groups.length === 0 ? (
        <div className="pt-4 sm:p-6">
          <EmptyState
            icon={Video}
            title={completed ? "No completed workshops" : "No upcoming workshops"}
            description={
              from || to
                ? "No sessions on these dates. Try other dates, or clear them."
                : completed
                  ? "Sessions you could have joined show up here once they are over."
                  : "When a live session is scheduled for something you bought, it shows up here."
            }
          />
        </div>
      ) : (
        <div className="space-y-5 pt-4 sm:p-6">
          {groups.map((g) => (
            <section key={g.day} aria-label={g.day} className="space-y-3">
              <h2 className="rounded-md bg-slate-100 px-4 py-2.5 text-[15px] font-medium text-slate-700">{g.day}</h2>
              {g.items.map((s) => {
                const w = s.workshop;
                const tz = w.timezone;
                const opens = new Date(s.startsAt.getTime() - JOIN_EARLY_MIN * 60000);
                const upsell = !completed && w.upsellOffer?.status === "PUBLISHED" && !owned.has(w.upsellOfferId) ? w.upsellOffer : null;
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
                        {completed ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" aria-hidden />
                            Completed
                          </span>
                        ) : (
                          <JoinButton id={s.id} startsAt={s.startsAt.toISOString()} endsAt={s.endsAt.toISOString()} opensAt={`${zonedTime(opens, tz)}${zonedDayLabel(opens, tz) === g.day ? "" : `, ${zonedDayLabel(opens, tz)}`}`} />
                        )}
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

export default function Page({ searchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <Workshops searchParams={searchParams} />
    </Suspense>
  );
}
