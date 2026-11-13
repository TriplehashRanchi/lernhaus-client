"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Eye, EyeOff, Mail } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { createClient } from "@/lib/supabase/client";
import { IndiaFlag } from "@/components/icons/india-flag";
import { completeSignIn } from "./actions";
import { checkPassword, emailSchema, nameSchema, phoneSchema } from "@/lib/validation";

const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";

const copy = {
  login: {
    title: "Welcome back",
    subtitle: "Log in to manage your courses or continue learning.",
    submit: "Log in",
    busy: "Logging in…",
    swap: { text: "New here?", label: "Create an account", href: "/signup" },
  },
  signup: {
    title: "Create your account",
    subtitle: "Start selling your courses or learning from creators.",
    submit: "Create account",
    busy: "Creating account…",
    swap: { text: "Already have an account?", label: "Log in", href: "/login" },
  },
};

const inputClass =
  "mt-1.5 block w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-base outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-[invalid=true]:border-red-500";
const primaryBtn =
  "flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-70";

// Turns Supabase's weak_password reasons into a helpful message.
function weakPasswordMessage(reasons = []) {
  const tips = [];
  if (reasons.includes("length")) tips.push("use at least 8 characters");
  if (reasons.includes("characters")) {
    tips.push("mix lowercase, uppercase, numbers and symbols");
  }
  if (reasons.includes("pwned")) {
    tips.push("avoid passwords that appeared in known data leaks");
  }
  return tips.length
    ? `This password is too weak. Please ${tips.join(", ")}.`
    : "This password is too weak. Try a longer one that mixes letters, numbers and symbols.";
}

function Field({ id, label, error, children }) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-sm font-medium">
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

export default function LoginForm({ next, mode }) {
  const c = copy[mode];
  const isSignup = mode === "signup";

  const [values, setValues] = useState({ name: "", phone: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  // True once sign-in succeeded and the browser is about to load the next page.
  const [redirecting, setRedirecting] = useState(false);
  // false on the server and during hydration, true once React has attached to the page.
  // Stops a click before hydration from falling back to a native form submit.
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);

  const strength = checkPassword(values.password, {
    email: values.email,
    name: values.name,
  });
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const swapHref =
    next && next !== "/dashboard"
      ? `${c.swap.href}?next=${encodeURIComponent(next)}`
      : c.swap.href;
  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function google() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) setFormError(error.message);
  }

  async function finish() {
    let res;
    try {
      res = await completeSignIn(next);
    } catch {
      res = { ok: false, error: "Network problem. Please try again." };
    }
    if (!res.ok) {
      setBusy(false);
      setFormError(res.error);
      return;
    }
    // Full page load, not a client-side navigation: the session cookies just changed,
    // so the next page must be rendered fresh by the server, never from the router cache.
    setRedirecting(true);
    window.location.assign(res.next);
  }

  async function submit(e) {
    e.preventDefault();
    setFormError("");

    // Read from the form itself, not React state: text typed before the page finished
    // hydrating lives only in the DOM, and state would still be empty.
    const fd = new FormData(e.currentTarget);
    const v = {
      name: String(fd.get("name") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? ""),
      password: String(fd.get("password") ?? ""),
    };
    setValues(v);
    const strengthNow = checkPassword(v.password, { email: v.email, name: v.name });

    const checks = {
      email: emailSchema.safeParse(v.email),
      password: v.password
        ? { success: true, data: v.password }
        : { success: false, error: { issues: [{ message: "Enter your password" }] } },
    };
    if (isSignup) {
      checks.name = nameSchema.safeParse(v.name);
      checks.phone = phoneSchema.safeParse(v.phone);
      if (v.password && !strengthNow.ok) {
        checks.password = { success: false, error: { issues: [{ message: strengthNow.message }] } };
      }
    }
    const fieldErrors = {};
    for (const [k, r] of Object.entries(checks)) {
      if (!r.success) fieldErrors[k] = r.error.issues[0].message;
    }
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;

    setBusy(true);
    const supabase = createClient();
    const email = checks.email.data;
    const password = checks.password.data;

    if (isSignup) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callbackUrl(),
          data: { full_name: checks.name.data, phone: checks.phone.data },
        },
      });
      if (error) {
        setBusy(false);
        if (error.code === "weak_password") {
          // Shown under the password field; Supabase lists why it was rejected.
          setErrors({ password: weakPasswordMessage(error.reasons) });
        } else {
          setFormError(error.message);
        }
        return;
      }
      // Existing email: Supabase returns a user with no identities and no error.
      if (data.user && data.user.identities?.length === 0) {
        setBusy(false);
        setFormError("An account with this email already exists. Log in instead.");
        return;
      }
      if (data.session) return finish();
      // Email confirmation is switched on in Supabase: ask them to confirm.
      setBusy(false);
      setConfirmEmail(true);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      setFormError(
        /invalid login credentials/i.test(error.message)
          ? "Incorrect email or password."
          : /email not confirmed/i.test(error.message)
            ? "Please confirm your email first. Check your inbox for the link."
            : error.message
      );
      return;
    }
    return finish();
  }

  if (confirmEmail) {
    return (
      <div role="status">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Mail className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">Confirm your email</h1>
        <p className="mt-2 text-muted-foreground">
          We sent a confirmation link to{" "}
          <span className="font-medium text-foreground">{values.email}</span>.
          Open it on this device, then log in.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">{c.title}</h1>
      <p className="mt-2 text-muted-foreground">{c.subtitle}</p>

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

      <form onSubmit={submit} noValidate className={googleEnabled ? "" : "mt-8"}>
        {isSignup && (
          <>
            <Field id="name" label="Full name" error={errors.name}>
              <input
                id="name"
                autoComplete="name"
                placeholder="Your name"
                name="name"
                onChange={set("name")}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
                className={inputClass}
              />
            </Field>
            <Field id="phone" label="Phone number" error={errors.phone}>
              <div
                className="mt-1.5 flex overflow-hidden rounded-lg border border-border bg-background transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 has-[input[aria-invalid=true]]:border-red-500"
              >
                <span className="flex shrink-0 items-center gap-2 border-r border-border px-3.5 text-base text-foreground">
                  <IndiaFlag title="India" className="h-4 w-6" />
                  +91
                </span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="Enter your phone number"
                  name="phone"
                  onChange={set("phone")}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-base outline-none placeholder:text-slate-400"
                />
              </div>
            </Field>
          </>
        )}

        <Field id="email" label="Email address" error={errors.email}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            name="email"
            onChange={set("email")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            className={inputClass}
          />
        </Field>

        <Field id="password" label="Password" error={errors.password}>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder={isSignup ? "At least 8 characters" : "Your password"}
              name="password"
              onChange={set("password")}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
              className={`${inputClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 mt-0.75 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" aria-hidden />
              ) : (
                <Eye className="h-5 w-5" aria-hidden />
              )}
            </button>
          </div>
          {isSignup && values.password && (
            <div className="mt-2" aria-live="polite">
              <div className="flex gap-1" aria-hidden>
                {[1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full ${
                      !strength.ok
                        ? i === 1
                          ? "bg-red-500"
                          : "bg-border"
                        : i <= strength.score
                          ? strength.score === 3
                            ? "bg-green-500"
                            : "bg-amber-500"
                          : "bg-border"
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {!strength.ok
                  ? strength.message
                  : ["", "Okay", "Good", "Strong"][strength.score]}
              </p>
            </div>
          )}
        </Field>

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

      {redirecting && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-white/90 backdrop-blur-sm">
          <Spinner size={72} label="Redirecting" />
          <p className="text-sm font-medium text-slate-700">
            {mode === "signup" ? "Creating your account…" : "Signing you in…"}
          </p>
        </div>
      )}

      <p className="mt-8 text-sm text-muted-foreground">
        {c.swap.text}{" "}
        <Link href={swapHref} className="font-medium text-brand-600 hover:text-brand-700">
          {c.swap.label}
        </Link>
      </p>
    </div>
  );
}
