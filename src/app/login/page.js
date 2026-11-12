import { Suspense } from "react";
import AuthShell from "./auth-shell";
import LoginForm from "./login-form";
import { safeNext } from "@/lib/auth";

export const metadata = { title: "Log in" };

async function Form({ searchParams, mode }) {
  const sp = await searchParams;
  return (
    <>
      {sp.error && (
        <p role="alert" className="mb-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Sign-in failed or the link expired. Please try again.
        </p>
      )}
      <LoginForm next={safeNext(sp.next)} mode={mode} />
    </>
  );
}

export default function LoginPage({ searchParams }) {
  return (
    <AuthShell>
      <Suspense>
        <Form searchParams={searchParams} mode="login" />
      </Suspense>
    </AuthShell>
  );
}
