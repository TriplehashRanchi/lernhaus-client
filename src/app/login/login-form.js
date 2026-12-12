"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { LogoMark } from "@/components/logo-mark";
import { isAcademy, site } from "@/lib/site";
import { Spinner } from "@/components/ui/spinner";
import { createClient } from "@/lib/supabase/client";
import { IndiaFlag } from "@/components/icons/india-flag";
import { requestCode, verifyCode } from "./actions";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";
import { CODE_LENGTH } from "@/lib/code-length";
import { noAccountMessage } from "@/lib/no-account";

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";

const copy = {
  login: {
    title: `Continue to ${site.name}`,
    subtitle: "Welcome back! Please enter your details.",
    submit: "Request OTP",
    busy: "Sending OTP…",
    swap: { text: "Not registered yet?", label: "Sign Up", href: "/signup" },
  },
  signup: {
    title: "Welcome! Let’s get you set up",
    subtitle: "You can always change these later.",
    submit: "Get started",
    busy: "Sending OTP…",
    swap: { text: "Already have an account?", label: "Login", href: "/login" },
  },
};

const inputClass =
  "block h-12 w-full rounded-lg border border-border bg-background px-3.5 text-base outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-[invalid=true]:border-red-500";
const primaryBtn =
  "flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-base font-semibold text-white transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-70";

const REQUEST_ERRORS = {
  limit: "Too many codes were requested. Please try again in about an hour.",
  failed: "We couldn't send the email right now. Please try again in a moment.",
  send_failed: "We couldn't send the email right now. Please try again in a moment.",
  not_configured: "Email is not set up on this server yet. Please contact support.",
};

function Field({ id, label, error, children }) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function LoginForm({ next, mode, defaultEmail = "" }) {
  const c = copy[mode];
  const isSignup = mode === "signup";
  // false on the server and during hydration, true once React has attached to the page.
  // Stops a click before hydration from falling back to a native form submit.
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);

  const [step, setStep] = useState("details"); // details | code
  const [values, setValues] = useState({ name: "", phone: "", email: defaultEmail });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [redirecting, setRedirecting] = useState(false);
  const codeRef = useRef(null);
  const inflight = useRef(false); // stops a code being checked twice (typing the last digit, then Enter)

  // Counts down the "resend" timer, one second at a time.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const swapHref = (() => {
    const params = new URLSearchParams();
    if (next) params.set("next", next);
    return params.size ? `${c.swap.href}?${params}` : c.swap.href;
  })();

  async function google() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next || "/dashboard")}`,
      },
    });
    if (error) setFormError(error.message);
  }

  // Emails a code. Used by the first submit and by "Resend code".
  async function sendCode(v) {
    setBusy(true);
    setFormError("");
    let res;
    try {
      res = await requestCode({ intent: mode, email: v.email, name: v.name, phone: v.phone });
    } catch {
      res = { error: "failed" };
    }
    setBusy(false);

    if (res?.fieldErrors) {
      setErrors(res.fieldErrors);
      setStep("details");
      return false;
    }
    if (res?.ok || res?.error === "wait") {
      // "wait" means a code was sent a moment ago, so go to the code screen without sending another.
      setCooldown(res.resendIn ?? res.waitSeconds ?? 60);
      setCode("");
      setStep("code");
      setTimeout(() => codeRef.current?.focus(), 50);
      return true;
    }
    if (res?.error === "no_account") {
      setErrors({ email: noAccountMessage() });
      setStep("details");
      return false;
    }
    setFormError(REQUEST_ERRORS[res?.error] ?? REQUEST_ERRORS.failed);
    return false;
  }

  async function submitDetails(e) {
    e.preventDefault();
    setFormError("");

    // Read from the form itself, not React state: text typed before the page finished
    // hydrating lives only in the DOM, and state would still be empty.
    const fd = new FormData(e.currentTarget);
    const v = {
      name: String(fd.get("name") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? ""),
    };
    setValues(v);

    const checks = { email: emailSchema.safeParse(v.email) };
    if (isSignup) {
      checks.name = nameSchema.safeParse(v.name);
      checks.phone = phoneSchema.safeParse(v.phone);
    }
    const next_ = {};
    for (const [key, r] of Object.entries(checks)) if (!r.success) next_[key] = r.error.issues[0].message;
    if (isSignup && fd.get("terms") !== "on") next_.terms = "Please agree to the terms to continue.";
    setErrors(next_);
    if (Object.keys(next_).length) return;

    await sendCode({ ...v, email: checks.email.data });
  }

  async function submitCode(e, override) {
    e?.preventDefault();
    if (inflight.current) return;
    const digits = (override ?? code).replace(/\D/g, "");
    if (digits.length !== CODE_LENGTH) {
      setFormError(`Enter the ${CODE_LENGTH}-digit code from the email.`);
      return;
    }
    inflight.current = true;
    setBusy(true);
    setFormError("");
    let res;
    try {
      res = await verifyCode({ email: values.email, code: digits, next });
    } catch {
      res = { error: "failed", message: "Network problem. Please try again." };
    }
    if (!res?.ok) {
      inflight.current = false;
      setBusy(false);
      setFormError(res?.message ?? "We couldn't sign you in. Please try again.");
      setCode("");
      codeRef.current?.focus();
      return;
    }
    // Full page load, not a client-side navigation: the session cookies just changed,
    // so the next page must be rendered fresh by the server, never from the router cache.
    setRedirecting(true);
    window.location.assign(res.next);
  }

  function onCodeChange(e) {
    const digits = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    setFormError("");
    // The sixth digit (typed or pasted) checks the code straight away.
    if (digits.length === CODE_LENGTH) submitCode(null, digits);
  }

  const overlay = redirecting && (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-white/90 backdrop-blur-sm">
      <Spinner size={72} label="Redirecting" />
      <p className="text-sm font-medium text-slate-700">{isSignup ? "Setting up your account…" : "Signing you in…"}</p>
    </div>
  );

  if (step === "code") {
    return (
      <div>
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Mail className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-muted-foreground">
          {isSignup ? `We sent a ${CODE_LENGTH}-digit code to ` : "If "}
          <span className="font-medium text-foreground">{values.email}</span>
          {isSignup ? "." : ` has an account, we sent it a ${CODE_LENGTH}-digit code.`} It expires in 10 minutes.
        </p>

        <form onSubmit={submitCode} noValidate className="mt-8">
          <label htmlFor="code" className="block text-sm font-medium">
            {CODE_LENGTH}-digit code
          </label>
          <input
            ref={codeRef}
            id="code"
            name="code"
            value={code}
            onChange={onCodeChange}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            aria-invalid={Boolean(formError)}
            aria-describedby={formError ? "code-error" : undefined}
            className={`${inputClass} text-center font-mono text-3xl tracking-[0.5em]`}
          />
          {formError && (
            <p id="code-error" role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          )}
          <button type="submit" disabled={busy || !hydrated || code.length !== CODE_LENGTH} className={`${primaryBtn} mt-4`}>
            {busy && <Spinner size={18} label="" className="text-white" />}
            {busy ? "Checking…" : "Verify and continue"}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
          <button
            type="button"
            disabled={cooldown > 0 || busy}
            onClick={() => sendCode(values)}
            className="font-medium text-brand-600 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-muted-foreground"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("details");
              setCode("");
              setFormError("");
            }}
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Use a different email
          </button>
        </div>
        {overlay}
      </div>
    );
  }

  return (
    <div>
      <Link href="/" aria-label="Home" className="hidden h-14 w-14 lg:block">
        <LogoMark className="h-14 w-14" />
      </Link>
      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-slate-700 sm:text-[2.1rem] lg:mt-8">{c.title}</h1>
      <p className="mt-4 text-lg">{c.subtitle}</p>

      {googleEnabled && (
        <>
          <button
            type="button"
            onClick={google}
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            Continue with Google
          </button>
          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form onSubmit={submitDetails} noValidate className={googleEnabled ? "" : "mt-8"}>
        {isSignup && (
            <Field id="name" label="Full name" error={errors.name}>
              <input
                id="name"
                autoComplete="name"
                placeholder="Enter name"
                name="name"
                defaultValue={values.name}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
                className={inputClass}
              />
            </Field>
        )}

        <Field id="email" label="Email address" error={errors.email}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="Enter your email"
            name="email"
            defaultValue={values.email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            className={inputClass}
          />
        </Field>

        {isSignup && (
          <>
            <Field id="phone" label="Phone number" error={errors.phone}>
              <div className="flex h-12 overflow-hidden rounded-lg border border-border bg-background transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 has-[input[aria-invalid=true]]:border-red-500">
                <span className="flex shrink-0 items-center gap-2 border-r border-border px-3.5 text-base text-foreground">
                  <IndiaFlag title="India" className="h-4 w-6" />
                  +91
                </span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="Enter phone number"
                  name="phone"
                  defaultValue={values.phone}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                  className="min-w-0 flex-1 bg-transparent px-3.5 text-base outline-none placeholder:text-slate-500"
                />
              </div>
            </Field>

            <div className="mb-4">
              <label className="flex items-start gap-3 text-[15px] leading-snug">
                <input type="checkbox" name="terms" aria-invalid={Boolean(errors.terms)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
                <span>
                  I have read and agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-medium text-brand-600 hover:underline">Terms of Service</Link> and{" "}
                  <Link href="/privacy" target="_blank" className="font-medium text-brand-600 hover:underline">Privacy Policy</Link>.
                </span>
              </label>
              {errors.terms && <p className="mt-1.5 text-sm text-red-600">{errors.terms}</p>}
            </div>
          </>
        )}

        <button type="submit" disabled={busy || !hydrated} className={primaryBtn}>
          {busy && <Spinner size={18} label="" className="text-white" />}
          {busy ? c.busy : c.submit}
        </button>

        {formError && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}
      </form>

      {/* An academy's students get their account when they buy, so it has no sign-up page to link to. */}
      {!isAcademy() && (
        <p className="mt-5 text-center text-sm text-muted-foreground">
          {c.swap.text}{" "}
          <Link href={swapHref} className="font-medium text-brand-600 hover:text-brand-700">
            {c.swap.label}
          </Link>
        </p>
      )}
      {overlay}
    </div>
  );
}
