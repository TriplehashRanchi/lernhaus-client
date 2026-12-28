import Link from "next/link";
import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { hashcal, HashcalError, hashcalMessage } from "@/lib/hashcal";
import { getHashcalAccount, hashcalKey, hashcalOn } from "@/lib/hashcal-account";
import { BOOKINGS_PATH as PATH, canChangeBooking, formatAnswer } from "@/lib/hashcal-meta";
import { Pager } from "@/components/dashboard/pager";
import { BookingsList } from "@/components/bookings/bookings-list";
import { HashcalNotice, NotConnected } from "@/components/bookings/not-connected";
import { cn } from "@/lib/utils";

export const metadata = { title: "Bookings" };

const PAGE_SIZE = 20;

function when(booking) {
  const zone = booking.bookingPage?.timezone || "Asia/Kolkata";
  const text = new Intl.DateTimeFormat("en-IN", { timeZone: zone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(booking.startTime));
  return `${text} (${zone})`;
}

function view(booking, account) {
  const url = booking.metadata?.meetingUrl;
  return {
    id: booking.id,
    pageId: booking.bookingPageId,
    pageTitle: booking.bookingPage?.title ?? "Booking page",
    timezone: booking.bookingPage?.timezone || "Asia/Kolkata",
    when: when(booking),
    status: booking.status,
    name: booking.bookerName,
    email: booking.bookerEmail,
    meetingUrl: /^https?:\/\//.test(url ?? "") ? url : null,
    host: booking.userId === account.userId ? null : (booking.user?.name ?? "A team member"),
    answers: (booking.answers ?? []).map((a) => ({ label: a.question?.label ?? "Question", value: formatAnswer(a.answer) })),
    canChange: canChangeBooking(booking, account),
  };
}

export default async function BookingsPage({ searchParams }) {
  const { creator, member } = await requireModule("bookings", PATH);
  if (!hashcalOn() || creator.isDemo) notFound();
  const account = await getHashcalAccount(creator.id);
  const sp = await searchParams;
  const tab = sp.tab === "past" ? "past" : "upcoming";

  let bookings = [];
  let me = null;
  let error = null;
  if (account) {
    const key = await hashcalKey(creator.id);
    const range = tab === "past" ? "to" : "from";
    try {
      const [list, info] = await Promise.all([
        hashcal("GET", `/api/v1/bookings?${range}=${encodeURIComponent(new Date().toISOString())}`, { key }),
        hashcal("GET", "/api/v1/integration/me", { key }),
      ]);
      bookings = tab === "past" ? [...list.bookings].reverse() : list.bookings;
      me = info;
    } catch (e) {
      if (!(e instanceof HashcalError)) throw e;
      error = hashcalMessage(e);
    }
  }

  const pages = Math.max(1, Math.ceil(bookings.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, parseInt(sp.page, 10) || 1));
  const shown = bookings.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((b) => view(b, account));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
      {!account ? (
        <NotConnected isOwner={!member} />
      ) : (
        <>
          {me && !me.calendarConnected && (
            <HashcalNotice action={<a href={`${me.bookingBaseUrl}/settings`} target="_blank" rel="noreferrer" className="font-semibold underline">Open HashCal</a>}>
              Google Calendar is not connected in HashCal, so your pages can&apos;t take bookings yet.
            </HashcalNotice>
          )}
          <nav aria-label="Which bookings" className="flex gap-2">
            {[["upcoming", "Upcoming"], ["past", "Past"]].map(([value, label]) => (
              <Link key={value} href={`${PATH}?tab=${value}`} aria-current={tab === value ? "page" : undefined} className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === value ? "bg-brand-50 text-slate-900" : "text-muted-foreground hover:bg-muted")}>
                {label}
              </Link>
            ))}
          </nav>
          {error ? (
            <HashcalNotice action={!member && <Link href="/dashboard/settings/hashcal" className="font-semibold underline">HashCal settings</Link>}>{error}</HashcalNotice>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border bg-background">
              <BookingsList bookings={shown} upcoming={tab === "upcoming"} />
              <Pager page={page} pages={pages} total={bookings.length} pageSize={PAGE_SIZE} hrefFor={(n) => `${PATH}?tab=${tab}&page=${n}`} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
