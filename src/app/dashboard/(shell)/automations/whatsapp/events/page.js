import { requireModule } from "@/lib/auth";
import { getWhatsapp, whatsappOn } from "@/lib/whatsapp";
import { WhatsappEvents } from "@/components/automations/whatsapp-events";
import { ConnectNotice, WhatsappOff } from "@/components/automations/whatsapp-shell";

export const metadata = { title: "WhatsApp events" };

// Which template each event sends, and whether it is switched on.
export default async function WhatsappEventsPage() {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/events");
  if (!whatsappOn() && !creator.isDemo) return <WhatsappOff title="WhatsApp events" />;

  const { account, templates, events } = await getWhatsapp(creator.id);
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <h1 className="sr-only">WhatsApp events</h1>
      <ConnectNotice account={account} />
      <WhatsappEvents events={events} templates={templates.map(({ id, kind, name, status, body }) => ({ id, kind, name, status, body }))} />
    </div>
  );
}
