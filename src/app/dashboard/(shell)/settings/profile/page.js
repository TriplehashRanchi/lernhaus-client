import { requireModule } from "@/lib/auth";
import { ProfileForm } from "@/components/settings/profile-form";
import { SettingsHeader } from "@/components/settings/settings-shell";

export const metadata = { title: "Personal information" };

export default async function ProfileSettingsPage() {
  const { creator } = await requireModule("storefront", "/dashboard/settings/profile");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Personal information" description="How you appear on your offer pages and in emails." />
      <ProfileForm displayName={creator.displayName} slug={creator.slug} bio={creator.bio} avatarUrl={creator.avatarUrl} />
    </div>
  );
}
