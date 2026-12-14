import Link from "next/link";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { joinState, platformInfo, toZonedInput, zonedDayLabel, zonedTime, zonedToUtc, zoneShortName } from "@/lib/workshops";
import { zoomCredsFor } from "@/lib/zoom";
import { Pager } from "@/components/dashboard/pager";
import { WorkshopsBoard } from "@/components/workshops/workshops-board";
import { cn } from "@/lib/utils";

export const metadata = { title: "Workshops" };

const PATH = "/dashboard/workshops";
const PAGE_SIZE = 20;
const one = (v) => (typeof v === "string" ? v : "");
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const dayStart = (v, add = 0) => {
  const [y, m, d] = v.split("-").map(Number);
  return zonedToUtc({ y, m, d: d + add, h: 0, min: 0 }, "Asia/Kolkata");
};

export default async function WorkshopsPage({ searchParams }) {
  const { creator } = await requireModule("workshops", PATH);
  const sp = await searchParams;
  const tab = sp.tab === "completed" ? "completed" : "upcoming";
  const from = isDay(one(sp.from)) ? one(sp.from) : "";
  const to = isDay(one(sp.to)) ? one(sp.to) : "";
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);
  const now = new Date();

  const where = {
    workshop: { creatorId: creator.id },
    endsAt: tab === "upcoming" ? { gt: now } : { lte: now },
    ...(from || to ? { startsAt: { ...(from ? { gte: dayStart(from) } : {}), ...(to ? { lt: dayStart(to, 1) } : {}) } } : {}),
  };

  const [total, occurrences, offers, zoomCreds] = await Promise.all([
    db.workshopOccurrence.count({ where }),
    db.workshopOccurrence.findMany({
      where,
      orderBy: { startsAt: tab === "upcoming" ? "asc" : "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        workshop: {
          include: {
            offers: { include: { offer: { select: { id: true, title: true, slug: true, priceInr: true, type: true } } } },
            upsellOffer: { select: { title: true } },
          },
        },
      },
    }),
    db.offer.findMany({
      where: { creatorId: creator.id, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, priceInr: true, type: true, status: true },
    }),
    zoomCredsFor(creator.id).catch(() => null),
  ]);

  const rows = occurrences.map((o) => {
    const w = o.workshop;
    const tz = w.timezone;
    const first = toZonedInput(w.startsAt, tz);
    return {
      id: o.id,
      number: o.number,
      of: w.recurrence?.count ?? 1,
      day: zonedDayLabel(o.startsAt, tz),
      time: `${zonedTime(o.startsAt, tz)} - ${zonedTime(o.endsAt, tz)}`,
      zone: zoneShortName(o.startsAt, tz),
      endTime: zonedTime(o.endsAt, tz),
      state: joinState(o, now),
      platformLabel: platformInfo(w.platform).short,
      workshop: {
        id: w.id,
        title: w.title,
        description: w.description ?? "",
        thumbnailUrl: w.thumbnailUrl,
        platform: w.platform,
        meetingUrl: w.meetingUrl,
        waitingRoom: w.waitingRoom,
        autoRecording: w.autoRecording,
        timezone: tz,
        date: first.date,
        time: first.time,
        firstLabel: `${zonedDayLabel(w.startsAt, tz)}, ${zonedTime(w.startsAt, tz)}`,
        durationMin: w.durationMin,
        recurrence: w.recurrence,
        offerIds: w.offers.filter((x) => !x.excluded).map((x) => x.offerId),
        excludedOfferIds: w.offers.filter((x) => x.excluded).map((x) => x.offerId),
        upsellOfferId: w.upsellOfferId,
        upsellTitle: w.upsellOffer?.title ?? null,
      },
      registration: w.offers
        .filter((x) => !x.excluded)
        .map(({ offer }) => ({
          id: offer.id,
          title: offer.title,
          price: offer.type === "FREE" || offer.priceInr === 0 ? "Free" : formatInr(offer.priceInr),
          path: `/c/${creator.slug}/${offer.slug}`,
        })),
    };
  });

  const offerOptions = offers.map((o) => ({
    id: o.id,
    title: o.title,
    price: o.type === "FREE" || o.priceInr === 0 ? "Free" : formatInr(o.priceInr),
    draft: o.status === "DRAFT",
  }));

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const query = (patch) => {
    const p = new URLSearchParams({ ...(tab === "completed" ? { tab } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), ...patch });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return s ? `${PATH}?${s}` : PATH;
  };

  return (
    <div className="mx-auto max-w-6xl">
      <section aria-label="Workshops" className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="px-4 pt-5 sm:px-6 sm:pt-6">
          <h1 className="text-2xl font-semibold tracking-tight">Workshops</h1>
          <nav aria-label="Workshop lists" className="mt-4 flex gap-6 border-b border-border">
            {[
              ["upcoming", "Upcoming"],
              ["completed", "Completed"],
            ].map(([key, label]) => (
              <Link
                key={key}
                href={key === "upcoming" ? PATH : `${PATH}?tab=completed`}
                aria-current={tab === key ? "page" : undefined}
                className={cn(
                  "-mb-px border-b-2 px-1 pb-3 text-base font-medium transition",
                  tab === key ? "border-brand-600 text-brand-700" : "border-transparent text-slate-600 hover:text-foreground"
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <WorkshopsBoard
          tab={tab}
          rows={rows}
          offers={offerOptions}
          from={from}
          to={to}
          zoomReady={Boolean(zoomCreds)}
          creator={{ name: creator.displayName, avatarUrl: creator.avatarUrl }}
        />

        <Pager page={page} pages={pages} total={total} pageSize={PAGE_SIZE} hrefFor={(n) => query({ page: n > 1 ? String(n) : "" })} />
      </section>
    </div>
  );
}
