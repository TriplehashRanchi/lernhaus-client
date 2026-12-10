import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { PayoutSection } from "@/components/settings/payout-section";
import { SettingsHeader } from "@/components/settings/settings-shell";
import { notFound } from "next/navigation";
import { isAcademy } from "@/lib/site";

export const metadata = { title: "Payment details" };

export default async function PayoutSettingsPage() {
  // Payouts exist only on the marketplace: an academy is paid straight into its own gateway.
  if (isAcademy()) notFound();
  const { creator } = await requireOwner("/dashboard/settings/payout");
  const [account, openPayouts] = await Promise.all([
    db.payoutAccount.findUnique({ where: { creatorId: creator.id } }),
    db.payout.count({ where: { creatorId: creator.id, status: "REQUESTED" } }),
  ]);

  // Only plain values go to the client. The encrypted secrets never leave the server.
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Payment details" description="Where we send the money you earn from your sales." />
      <PayoutSection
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
    </div>
  );
}
