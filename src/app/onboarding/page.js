import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { mySchool, requireUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin-emails";
import { isDemoEmail } from "@/lib/demo/constants";
import { canCreateSchool } from "@/lib/academy";
import { isAcademy } from "@/lib/site";
import { Logo } from "@/components/logo";
import { FormSkeleton } from "@/components/ui/page-skeletons";
import OnboardingForm from "./onboarding-form";

export const metadata = { title: "Set up your creator profile" };

async function Content() {
  await connection(); // session checks use the current time: render at request time
  const user = await requireUser("/onboarding");
  if (isAdminEmail(user.email)) redirect("/admin");
  // The demo accounts never set up a school of their own (see createCreatorProfile).
  if (isDemoEmail(user.email)) redirect("/demo");
  // The owner of a school, or someone on a school's team, already has a dashboard.
  if (await mySchool(user.id, user.email)) redirect("/dashboard");
  // On an academy only the owner has a school, and it needs no form: the dashboard sets it up.
  if (!(await canCreateSchool(user.email))) redirect("/learn");
  if (isAcademy()) redirect("/dashboard");
  // Someone who has bought a course is a student. To teach, they use a different account.
  if ((await db.enrollment.count({ where: { userId: user.id } })) > 0) redirect("/learn");
  // The same for an affiliate.
  if ((await db.affiliate.count({ where: { userId: user.id } })) > 0) redirect("/learn/affiliate");
  return <OnboardingForm defaultName={user.name ?? ""} />;
}

export default function OnboardingPage() {
  return (
    <div className="flex-1 bg-surface">
      <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-14">
        <Logo className="text-2xl" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Set up your creator profile</h1>
        <p className="mt-2 text-muted-foreground">
          Choose how you appear to your students: your name and photo show on your offer pages, receipts and emails. You
          can change everything later in Settings.
        </p>
        <div className="mt-8">
          <Suspense
            fallback={<FormSkeleton fields={4} />}
          >
            <Content />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
