import { Suspense } from "react";
import AuthShell from "./auth-shell";
import LoginForm from "./login-form";
import { safeNext } from "@/lib/auth";
import { emailSchema } from "@/lib/validation";

export const metadata = { title: "Log in" };

// The page the person asked for, or null so the server picks one (dashboard for creators,
// My courses for students).
function destination(sp) {
  const requested = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  return requested || null;
}

// An email passed in the address (from a receipt or an email we sent) is only used to fill the box.
function prefillEmail(sp) {
  const parsed = emailSchema.safeParse(typeof sp.email === "string" ? sp.email : "");
  return parsed.success ? parsed.data : "";
}

async function Form({ searchParams, mode }) {
  const sp = await searchParams;
  return (
    <>
      {sp.error && (
        <p role="alert" className="mb-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Sign-in failed or the link expired. Please try again.
        </p>
      )}
      <LoginForm next={destination(sp)} mode={mode} defaultEmail={prefillEmail(sp)} />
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
