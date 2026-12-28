import Link from "next/link";
import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { hashcal, HashcalError, hashcalMessage } from "@/lib/hashcal";
import { getHashcalAccount, hashcalKey, hashcalOn } from "@/lib/hashcal-account";
import { PAGES_PATH as PATH } from "@/lib/hashcal-meta";
import { PagesList } from "@/components/bookings/pages-list";
import { HashcalNotice, NotConnected } from "@/components/bookings/not-connected";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Booking pages" };

export default async function BookingPagesPage() {
  const { creator, member } = await requireModule("bookings", PATH);
  if (!hashcalOn() || creator.isDemo) notFound();
  const account = await getHashcalAccount(creator.id);

  let data = null;
  let error = null;
  if (account) {
    const key = await hashcalKey(creator.id);
    try {
      const [list, me] = await Promise.all([hashcal("GET", "/api/v1/booking-pages", { key }), hashcal("GET", "/api/v1/integration/me", { key })]);
      data = { me, pages: list.bookingPages };
    } catch (e) {
      if (!(e instanceof HashcalError)) throw e;
      error = hashcalMessage(e);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Booking pages</h1>
        {data && (
          <Button render={<Link href={`${PATH}/new`} />} nativeButton={false}>
            New booking page
          </Button>
        )}
      </div>
      {!account && <NotConnected isOwner={!member} />}
      {error && <HashcalNotice action={!member && <Link href="/dashboard/settings/hashcal" className="font-semibold underline">HashCal settings</Link>}>{error}</HashcalNotice>}
      {data && !data.me.calendarConnected && (
        <HashcalNotice action={<a href={`${data.me.bookingBaseUrl}/settings`} target="_blank" rel="noreferrer" className="font-semibold underline">Open HashCal</a>}>
          Google Calendar is not connected in HashCal, so your pages can&apos;t take bookings yet.
        </HashcalNotice>
      )}
      {data && (
        <PagesList
          pages={data.pages.map((p) => ({
            id: p.id,
            title: p.title,
            duration: p.duration,
            locationType: p.locationType,
            active: p.active,
            link: `${data.me.bookingBaseUrl}/${data.me.username}/${p.slug}`,
          }))}
        />
      )}
    </div>
  );
}
