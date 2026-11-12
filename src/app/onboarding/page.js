import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import OnboardingForm from "./onboarding-form";

export const metadata = { title: "Set up your creator page" };

async function Content() {
  await connection(); // session checks use the current time: render at request time
  const user = await requireUser("/onboarding");
  if (await db.creator.findUnique({ where: { userId: user.id } })) redirect("/dashboard");
  return <OnboardingForm defaultName={user.name ?? ""} />;
}

export default function OnboardingPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-12 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Set up your creator page</h1>
      <p className="mt-2 text-muted-foreground">
        This is the public page where students find your courses. You can change it later.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
          <Content />
        </Suspense>
      </div>
    </main>
  );
}
