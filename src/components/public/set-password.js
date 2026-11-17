"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { checkPassword } from "@/lib/validation";

// A guest account has no password yet. This lets the buyer choose one (they can skip it and
// use the login link we will email later).
export function SetPassword({ email }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const strength = checkPassword(password, { email });

  async function save(e) {
    e.preventDefault();
    setError("");
    if (!strength.ok) {
      setError(strength.message);
      return;
    }
    setBusy(true);
    const { error: err } = await createClient().auth.updateUser({ password, data: { guest_checkout: false } });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSaved(true);
    toast.success("Password saved");
  }

  if (saved) {
    return (
      <p className="rounded-xl bg-green-50 px-4 py-3 text-center text-sm text-green-800">
        Password saved. You can log in with {email} any time.
      </p>
    );
  }
  return (
    <form onSubmit={save} className="rounded-2xl bg-background p-5 shadow-sm">
      <label htmlFor="new-password" className="text-sm font-medium">
        Set a password (optional)
      </label>
      <p className="mt-0.5 text-xs text-muted-foreground">So you can log in again later with your email.</p>
      <div className="mt-3 flex gap-2">
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(error)}
          className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-base outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 aria-invalid:border-red-500"
        />
        <button
          type="submit"
          disabled={busy || !password}
          className="h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
