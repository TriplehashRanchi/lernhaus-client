import { requireModule } from "@/lib/auth";
import { demoContent } from "@/lib/demo/content";
import { getWhatsapp, getWhatsappProfile, whatsappOn } from "@/lib/whatsapp";
import { WhatsappOff } from "@/components/automations/whatsapp-shell";
import { WhatsappProfile } from "@/components/automations/whatsapp-profile";
import { WhatsappConnect } from "@/components/settings/whatsapp-connect";

export const metadata = { title: "WhatsApp account" };

// The school's own WhatsApp number, which its WhatsApp messages are sent from.
export default async function WhatsappAccountPage() {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/account");
  if (!whatsappOn() && !creator.isDemo) return <WhatsappOff title="WhatsApp account" />;
  const { account } = await getWhatsapp(creator.id);
  // The profile lives at WhatsApp. If it can't be read now, the rest of the page still works.
  // The demo school shows a sample profile; it never asks WhatsApp.
  const profile = account?.status !== "connected" ? null : creator.isDemo ? (demoContent.whatsapp?.profile ?? null) : await getWhatsappProfile(creator.id).catch(() => null);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Connect your own WhatsApp number. Your messages are sent from it, under your business name.</p>
      </div>
      <WhatsappConnect account={account} />
      {account?.status === "connected" && <WhatsappProfile profile={profile} />}
    </div>
  );
}
