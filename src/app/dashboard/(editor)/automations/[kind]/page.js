import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { kindFromSlug } from "@/lib/automation-meta";
import { getTemplate } from "@/lib/automations";
import { TemplateEditor } from "@/components/automations/template-editor";

export const metadata = { title: "Edit email" };

export default async function EditEmailPage({ params }) {
  const { kind: slug } = await params;
  const { user, creator } = await requireModule("automations", `/dashboard/automations/${slug}`);
  const kind = kindFromSlug(slug);
  if (!kind) notFound();

  const [template, settings] = await Promise.all([getTemplate(creator.id, kind), db.emailSettings.findUnique({ where: { creatorId: creator.id } })]);

  return (
    <TemplateEditor
      key={kind}
      kind={kind}
      template={{ subject: template.subject, body: template.body, buttonText: template.buttonText, delay: template.delay }}
      creatorName={creator.displayName}
      fromName={settings?.fromName ?? ""}
      creatorEmail={user.email}
    />
  );
}
