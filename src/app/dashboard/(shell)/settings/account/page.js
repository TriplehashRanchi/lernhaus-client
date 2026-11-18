import { requireCreator } from "@/lib/auth";
import { PhoneForm } from "@/components/settings/phone-form";
import { SettingsCard, SettingsHeader } from "@/components/settings/settings-shell";

export const metadata = { title: "Update number/email" };

export default async function AccountSettingsPage() {
  const { user } = await requireCreator("/dashboard/settings/account");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Update number/email" description="The details you sign in with and that we use to reach you." />

      <SettingsCard>
        <div className="border-b border-border px-6 py-5">
          <h2 className="text-lg font-semibold">Email address</h2>
          <p className="mt-1 text-sm text-muted-foreground">We email a sign-in code to this address each time you log in.</p>
        </div>
        <div className="space-y-2 p-6">
          <p className="text-base font-medium break-all">{user.email}</p>
          <p className="text-sm text-muted-foreground">
            Your email is what identifies your account, so it can&apos;t be changed here. To move to a different address, contact support.
          </p>
        </div>
      </SettingsCard>

      <SettingsCard>
        <div className="border-b border-border px-6 py-5">
          <h2 className="text-lg font-semibold">Phone number</h2>
          <p className="mt-1 text-sm text-muted-foreground">An Indian mobile number. It is used for your records and prefills checkout.</p>
        </div>
        <PhoneForm phone={user.phone} />
      </SettingsCard>
    </div>
  );
}
