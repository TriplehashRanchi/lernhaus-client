import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { hashcal, HashcalError } from "@/lib/hashcal";
import { getHashcalAccount, hashcalKey, hashcalOn } from "@/lib/hashcal-account";
import { PAGES_PATH as PATH } from "@/lib/hashcal-meta";
import { PageForm } from "@/components/bookings/page-form";

export const metadata = { title: "New booking page" };

export default async function NewBookingPage() {
  const { creator } = await requireModule("bookings", `${PATH}/new`);
  if (!hashcalOn() || creator.isDemo) notFound();
  const account = await getHashcalAccount(creator.id);
  if (!account) redirect(PATH);
  // Only for the links in the form; without it the form still works.
  const me = await hashcal("GET", "/api/v1/integration/me", { key: await hashcalKey(creator.id) }).catch((e) => {
    if (e instanceof HashcalError) return null;
    throw e;
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={PATH} className="text-sm font-medium text-muted-foreground hover:underline">
        ← Booking pages
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">New booking page</h1>
      <PageForm zones={Intl.supportedValuesOf("timeZone")} hashcalUrl={me?.bookingBaseUrl} linkPrefix={me ? `${me.bookingBaseUrl}/${me.username}/` : ""} />
    </div>
  );
}
