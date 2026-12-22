import { requireModule } from "@/lib/auth";
import { getWhatsapp, whatsappOn } from "@/lib/whatsapp";
import { WhatsappOff } from "@/components/automations/whatsapp-shell";
import { WhatsappConnect } from "@/components/settings/whatsapp-connect";

export const metadata = { title: "WhatsApp account" };

// The school's own WhatsApp number, which its WhatsApp messages are sent from.
export default async function WhatsappAccountPage() {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/account");
  if (!whatsappOn() || creator.isDemo) return <WhatsappOff title="WhatsApp account" />;
  const { account } = await getWhatsapp(creator.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Connect your own WhatsApp number. Your messages are sent from it, under your business name.</p>
      </div>
      <WhatsappConnect account={account} />
    </div>
  );
}
