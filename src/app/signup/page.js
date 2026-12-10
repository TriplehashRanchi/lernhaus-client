import { Suspense } from "react";
import { redirect } from "next/navigation";
import AuthShell from "../login/auth-shell";
import LoginForm from "../login/login-form";
import { safeNext } from "@/lib/auth";
import { emailSchema } from "@/lib/validation";
import { isAcademy } from "@/lib/site";

export const metadata = { title: "Sign up" };

async function Form({ searchParams }) {
  const sp = await searchParams;
  const requested = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  const email = emailSchema.safeParse(typeof sp.email === "string" ? sp.email : "");
  // An academy's students get their account when they buy a course, so there is no sign-up: send
  // them to the login page, keeping where they were going and the email they gave.
  if (isAcademy()) {
    const params = new URLSearchParams();
    if (requested) params.set("next", requested);
    if (email.success) params.set("email", email.data);
    redirect(params.size ? `/login?${params}` : "/login");
  }
  return <LoginForm next={requested || null} mode="signup" defaultEmail={email.success ? email.data : ""} />;
}

export default function SignupPage({ searchParams }) {
  return (
    <AuthShell footer={false}>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
