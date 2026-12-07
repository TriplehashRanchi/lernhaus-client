import { Suspense } from "react";
import AuthShell from "../login/auth-shell";
import LoginForm from "../login/login-form";
import { safeNext } from "@/lib/auth";
import { emailSchema } from "@/lib/validation";

export const metadata = { title: "Sign up" };

async function Form({ searchParams }) {
  const sp = await searchParams;
  const requested = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  const email = emailSchema.safeParse(typeof sp.email === "string" ? sp.email : "");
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
