"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { homeFor, safeNext, syncUser } from "@/lib/auth";
import { emailConfigured } from "@/lib/email";
import { requestLoginCode, verifyEmailCode } from "@/lib/login-code";
import { emailSchema, nameSchema, phoneSchema } from "@/lib/validation";

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
}

// Step 1 of logging in or signing up: email me a 6-digit code.
// Never throws: problems come back as { error, ... } so the form can show them.
export async function requestCode({ intent, email, name, phone }) {
  const mail = emailSchema.safeParse(email);
  if (!mail.success) return { error: "invalid", fieldErrors: { email: mail.error.issues[0].message } };

  let profile = {};
  if (intent === "signup") {
    const n = nameSchema.safeParse(name);
    const p = phoneSchema.safeParse(phone);
    const fieldErrors = {};
    if (!n.success) fieldErrors.name = n.error.issues[0].message;
    if (!p.success) fieldErrors.phone = p.error.issues[0].message;
    if (Object.keys(fieldErrors).length) return { error: "invalid", fieldErrors };
    profile = { name: n.data, phone: p.data };
  }
  if (!emailConfigured()) {
    return { error: "not_configured" };
  }

  try {
    return await requestLoginCode({
      email: mail.data,
      ...profile,
      intent: intent === "signup" ? "signup" : "login",
      ip: await clientIp(),
    });
  } catch (e) {
    console.error("requestCode failed", e);
    return { error: "failed" };
  }
}

// Step 2: check the code. On success this browser is signed in.
export async function verifyCode({ email, code, next }) {
  const ip = await clientIp();

  try {
    const checked = await verifyEmailCode(await createClient(), { email, code, ip });
    if (!checked.ok) return { error: checked.error, message: checked.message };

    const user = await syncUser(checked.authUser);
    const requested = next ? safeNext(next, "") : "";
    return { ok: true, next: requested || (await homeFor(user.id, user.email)) };
  } catch (e) {
    console.error("verifyCode failed", e);
    if (e?.code === "P2002") {
      return { error: "failed", message: "This email is already linked to another account record. Please contact support." };
    }
    return { error: "failed", message: "We couldn't sign you in. Please try again." };
  }
}
