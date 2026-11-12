import { Suspense } from "react";
import AuthShell from "../login/auth-shell";
import LoginForm from "../login/login-form";
import { safeNext } from "@/lib/auth";

export const metadata = { title: "Sign up" };

async function Form({ searchParams }) {
  const sp = await searchParams;
  return <LoginForm next={safeNext(sp.next)} mode="signup" />;
}

export default function SignupPage({ searchParams }) {
  return (
    <AuthShell>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
