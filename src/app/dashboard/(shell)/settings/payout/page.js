import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { PayoutForm } from "@/components/settings/payout-form";
import { SettingsCard, SettingsHeader } from "@/components/settings/settings-shell";

export const metadata = { title: "Payment details" };

export default async function PayoutSettingsPage() {
  const { creator } = await requireCreator("/dashboard/settings/payout");
  const [account, openPayouts] = await Promise.all([
    db.payoutAccount.findUnique({ where: { creatorId: creator.id } }),
    db.payout.count({ where: { creatorId: creator.id, status: "REQUESTED" } }),
  ]);

  // Only plain values go to the client. The encrypted secrets never leave the server.
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Payment details" description="Where we send the money you earn from your sales." />
      <SettingsCard>
        <PayoutForm
          account={
            account && {
              legalName: account.legalName,
              panLast4: account.panLast4,
              accountLast4: account.accountLast4,
              ifsc: account.ifsc,
              upiId: account.upiId,
              status: account.status,
              statusNote: account.statusNote,
            }
          }
          locked={openPayouts > 0}
        />
      </SettingsCard>
    </div>
  );
}
