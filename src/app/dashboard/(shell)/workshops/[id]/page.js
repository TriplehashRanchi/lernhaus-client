import Link from "next/link";
import { notFound } from "next/navigation";
import { Video } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { googleCalendarUrl, joinState, platformInfo, recurrenceLabel, workshopRegistrants, zonedDayLabel, zonedTime, zoneShortName } from "@/lib/workshops";
import { CopyLink, CopyOfferLink, ExtendButtons, JoinHostButton, Registrants } from "@/components/workshops/session-actions";

export const metadata = { title: "Workshop details" };

// One labelled row, like the reference: the label on the left, the value on the right, a line between rows.
function Row({ label, note, children }) {
  return (
    <div className="grid gap-2 border-t border-border py-6 md:grid-cols-[14rem_1fr] md:gap-6">
      <div>
        <p className="text-[15px] font-semibold">{label}</p>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      <div className="min-w-0 text-[15px]">{children}</div>
    </div>
  );
}

// Workshop details for one session (the "View details" page): everything about it, its links and who registered.
export default async function WorkshopDetailsPage({ params }) {
  const { id } = await params;
  const { creator } = await requireModule("workshops", `/dashboard/workshops/${id}`);
  const occ = await db.workshopOccurrence.findFirst({
    where: { id: String(id), workshop: { creatorId: creator.id } },
    include: {
      workshop: {
        include: {
          offers: { include: { offer: { select: { id: true, title: true, slug: true, priceInr: true, type: true } } } },
          upsellOffer: { select: { title: true } },
        },
      },
    },
  });
  if (!occ) notFound();

  const w = occ.workshop;
  const tz = w.timezone;
  const state = joinState(occ);
  const linked = w.offers.filter((o) => !o.excluded).map((o) => o.offer);
  const excluded = w.offers.filter((o) => o.excluded).map((o) => o.offer);
  const people = (await workshopRegistrants(w)).map((p) => ({ ...p, registeredAt: undefined, registeredOn: formatDate(p.registeredAt) }));
  const count = w.recurrence?.count ?? 1;
  const price = (o) => (o.type === "FREE" || o.priceInr === 0 ? "Free" : formatInr(o.priceInr));

  return (
    <div className="mx-auto max-w-6xl">
      <section className="rounded-2xl border border-border bg-background px-6 pb-4 pt-6">
        <Link href="/dashboard/workshops" className="text-[15px] text-brand-700 hover:underline">
          Back to Workshops
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4 pb-6">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-semibold tracking-tight">{w.title}</h1>
            {count > 1 && (
              <p className="mt-1 text-sm text-muted-foreground">
                Occurrence {occ.number} of {count} · {recurrenceLabel(w.recurrence)}
              </p>
            )}
          </div>
          <JoinHostButton occurrenceId={occ.id} state={state} />
        </div>

        <Row label="Extend duration" note={state === "ended" ? "This session has ended." : "Add time to this session."}>
          <ExtendButtons occurrenceId={occ.id} disabled={state === "ended"} />
        </Row>

        <Row label="Topic">{w.title}</Row>

        <Row label="Description">{w.description ? <p className="whitespace-pre-line leading-relaxed">{w.description}</p> : <span className="text-muted-foreground">No description</span>}</Row>

        <Row label="Thumbnail">
          {w.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={w.thumbnailUrl} alt="" className="aspect-video w-64 rounded-xl border border-border object-cover" />
          ) : (
            <div className="flex aspect-video w-64 items-center justify-center rounded-xl border border-dashed border-border bg-slate-50 text-slate-400">
              <Video className="h-8 w-8" aria-hidden />
            </div>
          )}
        </Row>

        <Row label="Service">
          {linked.length ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              {linked[0].title}
              {linked.length > 1 && (
                <span title={linked.slice(1).map((o) => o.title).join(", ")} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">
                  +{linked.length - 1}
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">No offer linked</span>
          )}
          {excluded.length > 0 && <p className="mt-1 text-sm text-muted-foreground">Not for buyers of: {excluded.map((o) => o.title).join(", ")}</p>}
          {w.upsellOffer && <p className="mt-1 text-sm text-muted-foreground">Upsell: {w.upsellOffer.title}</p>}
        </Row>

        <Row label="Platform">
          {platformInfo(w.platform).short}
          {w.platform !== "CUSTOM" && (
            <p className="mt-1 text-sm text-muted-foreground">
              {w.platform === "ZOOM_MEETING" && `Waiting room ${w.waitingRoom ? "on" : "off"} · `}Automatic recording {w.autoRecording ? "on" : "off"}
            </p>
          )}
        </Row>

        <Row label="Time">
          <p>
            {zonedDayLabel(occ.startsAt, tz)} {zonedTime(occ.startsAt, tz)} to {zonedTime(occ.endsAt, tz)} <span className="text-muted-foreground">{zoneShortName(occ.startsAt, tz)}</span>
          </p>
          <p className="mt-3 flex items-center gap-3">
            <span>Add to</span>
            <a
              href={googleCalendarUrl({ title: w.title, description: w.description, startsAt: occ.startsAt, endsAt: occ.endsAt, meetingUrl: w.meetingUrl })}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-100 px-4 font-semibold hover:bg-slate-200"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
                <rect x="3" y="4" width="18" height="17" rx="2" fill="#fff" stroke="#4285F4" strokeWidth="2" />
                <rect x="3" y="4" width="18" height="5" fill="#4285F4" />
                <text x="12" y="18.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#4285F4">
                  31
                </text>
              </svg>
              Google Calendar
            </a>
          </p>
        </Row>

        <Row label="Meeting link">
          <CopyLink text={w.meetingUrl} />
        </Row>

        <Row label="Registration link" note="(Service link)">
          {linked.length === 0 ? (
            <span className="text-muted-foreground">No offer linked</span>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-left text-[15px]">
                <thead className="border-b border-border">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Service
                    </th>
                    <th scope="col" className="w-40 border-l border-border px-4 py-3 font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {linked.map((o) => (
                    <tr key={o.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-4">
                        <p>{o.title}</p>
                        <p className="mt-1 flex items-center gap-2 font-medium">
                          {price(o)}
                          {price(o) !== "Free" && <span className="rounded bg-green-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Onetime</span>}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <CopyOfferLink path={`/c/${creator.slug}/${o.slug}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Row>

        <Row label="Registrations">
          <Registrants workshopId={w.id} people={people} />
        </Row>
      </section>
    </div>
  );
}
