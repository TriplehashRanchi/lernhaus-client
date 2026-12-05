import { requireModule } from "@/lib/auth";
import { getAutomations } from "@/lib/automations";
import { emailConfigured } from "@/lib/email";
import { EmailSettingsForm } from "@/components/automations/settings-form";
import { TemplateList } from "@/components/automations/template-list";

export const metadata = { title: "Automations" };

export default async function AutomationsPage() {
  const { user, creator } = await requireModule("automations", "/dashboard/automations");
  const { settings, templates } = await getAutomations(creator.id);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <h1 className="sr-only">Email automations</h1>
      {!emailConfigured() && (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Email sending is not set up on this server yet, so nothing will be sent.
        </p>
      )}
      <EmailSettingsForm settings={settings} creatorName={creator.displayName} creatorEmail={user.email} />
      <TemplateList templates={templates} />
    </div>
  );
}
