import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { SettingsHeader } from "@/components/settings/settings-shell";
import { ZoomConnect } from "@/components/settings/zoom-connect";

export const metadata = { title: "Zoom" };

// The creator's own Zoom account, used to make the in-built Zoom meetings and webinars of their workshops.
export default async function ZoomSettingsPage() {
  const { creator } = await requireModule("workshops", "/dashboard/settings/zoom");
  const account = await db.zoomAccount.findUnique({ where: { creatorId: creator.id } });

  // The secret never leaves the server; the form only learns that one is saved.
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Zoom" description="Connect your own Zoom account. Workshops you schedule with in-built Zoom are created on it, with you as the host." />
      <ZoomConnect
        account={
          account && {
            accountId: account.accountId,
            clientId: account.clientId,
            hostEmail: account.hostEmail ?? "",
            zoomEmail: account.zoomEmail,
            zoomName: account.zoomName,
          }
        }
      />
    </div>
  );
}
