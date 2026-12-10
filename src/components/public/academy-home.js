import { Suspense } from "react";
import { redirect } from "next/navigation";
import { homeForVisitor } from "@/lib/auth";
import { site } from "@/lib/site";
import AuthShell from "@/app/login/auth-shell";
import LoginForm from "@/app/login/login-form";

// An academy's home page is its login page. Students arrive from the academy's own website, buy on an offer
// page, and come back here to sign in; someone already signed in goes straight on (the owner to the
// dashboard, a student to My courses).

export function academyHomeMetadata() {
  return { title: { absolute: site.name }, description: site.tagline };
}

async function Entry() {
  const home = await homeForVisitor();
  if (home) redirect(home);
  return <LoginForm next={null} mode="login" defaultEmail="" />;
}

export function AcademyHome() {
  return (
    <AuthShell>
      <Suspense>
        <Entry />
      </Suspense>
    </AuthShell>
  );
}
