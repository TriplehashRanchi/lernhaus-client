import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { hashcal, HashcalError, hashcalMessage } from "@/lib/hashcal";
import { getHashcalAccount, hashcalKey, hashcalOn } from "@/lib/hashcal-account";
import { isId } from "@/lib/hashcal-guard";
import { PAGES_PATH as PATH } from "@/lib/hashcal-meta";
import { PageForm } from "@/components/bookings/page-form";
import { QuestionsEditor } from "@/components/bookings/questions-editor";
import { HashcalNotice } from "@/components/bookings/not-connected";

export const metadata = { title: "Edit booking page" };

export default async function EditBookingPage({ params }) {
  const { id } = await params;
  const { creator } = await requireModule("bookings", `${PATH}/${id}`);
  if (!hashcalOn() || creator.isDemo || !isId(id)) notFound();
  const account = await getHashcalAccount(creator.id);
  if (!account) redirect(PATH);
  const key = await hashcalKey(creator.id);

  let page = null;
  let me = null;
  let error = null;
  try {
    const [one, info] = await Promise.all([hashcal("GET", `/api/v1/booking-pages/${id}`, { key }), hashcal("GET", "/api/v1/integration/me", { key })]);
    page = one.bookingPage;
    me = info;
  } catch (e) {
    if (!(e instanceof HashcalError)) throw e;
    if (e.status === 404) notFound();
    error = hashcalMessage(e);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={PATH} className="text-sm font-medium text-muted-foreground hover:underline">
        ← Booking pages
      </Link>
      <h1 className="break-words text-2xl font-semibold tracking-tight">{page?.title ?? "Booking page"}</h1>
      {error && <HashcalNotice>{error}</HashcalNotice>}
      {page && (
        <>
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
            Team, payment and AI settings are managed in HashCal.{" "}
            <a href={`${me.bookingBaseUrl}/booking-pages/${page.id}`} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">
              Open this page in HashCal
            </a>
          </p>
          <PageForm key={page.id} page={page} zones={Intl.supportedValuesOf("timeZone")} hashcalUrl={me.bookingBaseUrl} linkPrefix={`${me.bookingBaseUrl}/${me.username}/`} />
          <QuestionsEditor
            pageId={page.id}
            questions={(page.questions ?? []).filter((q) => q.active !== false).map((q) => ({ id: q.id, label: q.label, type: q.type, required: q.required, options: q.options ?? [] }))}
          />
        </>
      )}
    </div>
  );
}
