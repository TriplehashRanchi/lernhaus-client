import { Suspense } from "react";
import { requireLearner } from "@/lib/auth";
import { profileLocked } from "@/lib/profile";
import { StudentProfileForm } from "@/components/account/student-profile-form";
import { SettingsHeader } from "@/components/settings/settings-shell";
import Loading from "./loading";

export const metadata = { title: "Personal information" };

async function Profile() {
  const user = await requireLearner("/learn/account/profile");
  return <StudentProfileForm name={user.name} phone={user.phone} email={user.email} avatarUrl={user.avatarUrl} locked={profileLocked(user)} />;
}

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <SettingsHeader title="Personal information" description="How you appear to coaches and other students." backHref="/learn/account" backLabel="My account" />
      <Suspense fallback={<Loading bare />}>
        <Profile />
      </Suspense>
    </div>
  );
}
