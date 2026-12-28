import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { getHashcalAccount, hashcalOn } from "@/lib/hashcal-account";
import { SettingsHeader } from "@/components/settings/settings-shell";
import { HashcalConnect } from "@/components/settings/hashcal-connect";

export const metadata = { title: "HashCal" };

export default async function HashcalSettingsPage() {
  const { creator, member } = await requireModule("bookings", "/dashboard/settings/hashcal");
  if (!hashcalOn() || creator.isDemo) notFound();
  const account = await getHashcalAccount(creator.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="HashCal" description="Connect your HashCal account to manage your booking pages and bookings here." />
      <HashcalConnect account={account && { name: account.name, username: account.username, last4: account.last4 }} isOwner={!member} />
    </div>
  );
}
