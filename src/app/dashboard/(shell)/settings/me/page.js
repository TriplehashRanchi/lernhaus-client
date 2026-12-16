import { redirect } from "next/navigation";
import { requireCreator } from "@/lib/auth";
import { profileLocked } from "@/lib/profile";
import { saveMemberProfile } from "@/app/dashboard/settings/actions";
import { StudentProfileForm } from "@/components/account/student-profile-form";
import { SettingsHeader } from "@/components/settings/settings-shell";

export const metadata = { title: "Personal information" };

// A team member's own name, phone and photo. (The owner's are on the Personal information page.)
export default async function MemberProfilePage() {
  const { user, member } = await requireCreator("/dashboard/settings/me");
  if (!member) redirect("/dashboard/settings/profile");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Personal information" description="Your name and photo, as your team and students see them." />
      <StudentProfileForm name={user.name} phone={user.phone} email={user.email} avatarUrl={user.avatarUrl} locked={profileLocked(user)} save={saveMemberProfile} showPhone={false} />
    </div>
  );
}
