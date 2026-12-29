import { redirect } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWhatsapp, whatsappOn } from "@/lib/whatsapp";
import { IMPORTED_KIND, NAME_MAX } from "@/lib/whatsapp-meta";
import { WhatsappOff } from "@/components/automations/whatsapp-shell";
import { WhatsappTemplateForm } from "@/components/automations/whatsapp-template-form";

export const metadata = { title: "Create WhatsApp template" };

// Write a new template. ?clone=<id> starts from a copy of one of the school's templates; ?for=<event> starts
// with that event chosen.
export default async function NewWhatsappTemplatePage({ searchParams }) {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/templates/new");
  if (!whatsappOn() && !creator.isDemo) return <WhatsappOff title="Create WhatsApp template" />;
  const sp = await searchParams;
  const { account } = await getWhatsapp(creator.id);
  if (account?.status !== "connected") redirect("/dashboard/automations/whatsapp/account");

  const from = sp?.clone ? await db.whatsappTemplate.findFirst({ where: { id: String(sp.clone), creatorId: creator.id } }) : null;
  const initial = from
    ? { kind: from.kind === IMPORTED_KIND ? "" : from.kind, name: `${from.name.slice(0, NAME_MAX - 5)}_copy`, body: from.body, buttonText: from.buttonText ?? "", buttonUrl: from.buttonUrl ?? "", category: from.category, headerType: from.headerType ?? "", headerUrl: from.headerUrl ?? "", headerName: from.headerName ?? "" }
    : { kind: String(sp?.for ?? "") };

  return (
    <div className="mx-auto max-w-6xl">
      {/* The key makes a fresh form for each starting point: without it, a form opened empty before keeps its empty fields. */}
      <WhatsappTemplateForm key={from?.id ?? `new:${initial.kind}`} initial={initial} />
    </div>
  );
}
