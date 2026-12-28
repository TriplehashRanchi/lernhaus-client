import { requireModule } from "@/lib/auth";
import { getWhatsapp, whatsappOn } from "@/lib/whatsapp";
import { ConnectNotice, WhatsappOff } from "@/components/automations/whatsapp-shell";
import { WhatsappTemplates } from "@/components/automations/whatsapp-templates";

export const metadata = { title: "WhatsApp templates" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

// The WhatsApp messages the school wrote, each with WhatsApp's decision on it.
export default async function WhatsappTemplatesPage() {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/templates");
  if (!whatsappOn() && !creator.isDemo) return <WhatsappOff title="WhatsApp templates" />;

  const { account, templates } = await getWhatsapp(creator.id);
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <h1 className="sr-only">WhatsApp templates</h1>
      <ConnectNotice account={account} />
      <WhatsappTemplates connected={account?.status === "connected"} templates={templates.map(({ createdAt, ...t }) => ({ ...t, created: day.format(createdAt) }))} />
    </div>
  );
}
