import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { loginCodeEmail } from "@/lib/email-templates";
import { isAdminEmail } from "@/lib/admin-emails";
import { isAcademyOwnerEmail } from "@/lib/academy";
import { CODE_LENGTH } from "@/lib/code-length";
import { emailSchema } from "@/lib/validation";
import { schoolFor } from "@/lib/team";

// Passwordless sign-in. Supabase makes the one-time code (via the admin API, so Supabase sends
// nothing itself); we email it through our own SMTP and Supabase checks it later. The code
// works once. How long it stays valid is set in Supabase: Authentication > Sign In / Providers >
// Email > "Email OTP Expiration", which should be 600 seconds to match CODE_MINUTES.

export const CODE_MINUTES = 10;
export const RESEND_SECONDS = 60;
const MAX_CODES_PER_EMAIL_PER_HOUR = 20;
const MAX_CODES_PER_IP_PER_HOUR = 60;
export const MAX_WRONG_CODES = 8; // per issued code; after that the person must ask for a new one

const ago = (ms) => new Date(Date.now() - ms);

// The app-store review account. Apple and Google reviewers cannot read an emailed code, so one student account can sign
// in with a fixed code instead. It is off unless both REVIEW_ACCOUNT_EMAIL and REVIEW_ACCOUNT_CODE (digits, as many as a
// normal code) are set, it only ever works for that one email, and only while that email is an existing student: never
// a school owner, a team member or an admin.
function reviewCode(email) {
  const reviewEmail = String(process.env.REVIEW_ACCOUNT_EMAIL ?? "").trim().toLowerCase();
  const code = String(process.env.REVIEW_ACCOUNT_CODE ?? "").trim();
  if (!reviewEmail || code.length !== CODE_LENGTH || !/^\d+$/.test(code)) return null;
  return String(email ?? "").trim().toLowerCase() === reviewEmail ? code : null;
}

async function reviewStudent(email) {
  if (!reviewCode(email) || isAdminEmail(email)) return null;
  const user = await db.user.findUnique({ where: { email: String(email).trim().toLowerCase() }, select: { id: true, email: true } });
  if (!user || (await schoolFor(user.id, user.email))) return null;
  return user;
}

const sameCode = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Asks for a sign-in code to be emailed.
//   intent "login":  only for emails that already have an account. For any other email nothing
//                    is sent and the answer is { error: "no_account" }. The exceptions are an email listed in ADMIN_EMAILS,
//                    an academy's ACADEMY_OWNER_EMAIL and an email a school has invited to its team: those are
//                    expected, so their account is created on the first login and they do not have to sign up.
//   intent "signup": creates the account if it does not exist yet (name and phone are stored on
//                    it) and sends the code. The email only becomes usable once the code is entered.
// Returns { ok: true, resendIn } or { error, waitSeconds? }.
export async function requestLoginCode({ email, name, phone, intent, ip }) {
  // The review account has nothing to email: it signs in with its fixed code.
  if (intent === "login" && (await reviewStudent(email))) return { ok: true, resendIn: RESEND_SECONDS };

  const last = await db.authEmailLog.findFirst({
    where: { email, kind: "code", createdAt: { gte: ago(RESEND_SECONDS * 1000) } },
    orderBy: { createdAt: "desc" },
  });
  if (last) {
    const waitSeconds = Math.max(1, Math.ceil(RESEND_SECONDS - (Date.now() - last.createdAt.getTime()) / 1000));
    return { error: "wait", waitSeconds };
  }
  const [byEmail, byIp] = await Promise.all([
    db.authEmailLog.count({ where: { email, kind: "code", createdAt: { gte: ago(60 * 60 * 1000) } } }),
    ip ? db.authEmailLog.count({ where: { ip, kind: "code", createdAt: { gte: ago(60 * 60 * 1000) } } }) : 0,
  ]);
  if (byEmail >= MAX_CODES_PER_EMAIL_PER_HOUR || byIp >= MAX_CODES_PER_IP_PER_HOUR) {
    return { error: "limit" };
  }

  const existing = await db.user.findUnique({ where: { email }, select: { id: true, name: true } });

  const adminEmail = isAdminEmail(email);

  // Unknown email on the login screen: send nothing and say so, so the person can fix a typo or use the email
  // they bought with (it is still counted, so the limits stop anyone testing many emails). The academy's owner
  // is the exception, like an admin: we set that email, and their first login creates the account.
  // A person a school invited to its team has no account until they first sign in with the invited email.
  const invited = intent === "login" && !existing && !adminEmail ? await db.teamMember.findUnique({ where: { email }, select: { id: true } }) : null;
  if (intent === "login" && !existing && !adminEmail && !isAcademyOwnerEmail(email) && !invited) {
    await db.authEmailLog.create({ data: { email, ip, kind: "code" } });
    return { error: "no_account" };
  }

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
    // Only used when this email has no auth account yet (sign up): becomes the profile details.
    options: existing ? undefined : { data: { full_name: name ?? (adminEmail ? "Platform Admin" : undefined), phone } },
  });
  const code = data?.properties?.email_otp;
  if (error || !code) {
    console.error("generateLink failed", error?.message ?? "no code returned");
    return { error: "failed" };
  }

  const sent = await sendEmail({ to: email, ...loginCodeEmail({ code, minutes: CODE_MINUTES, name: existing?.name }) });
  if (!sent.ok) return { error: "send_failed" };

  await db.authEmailLog.create({ data: { email, ip, kind: "code" } });
  return { ok: true, resendIn: RESEND_SECONDS };
}

// Wrong or expired codes for this email since the newest code was issued.
export async function wrongCodeCount(email) {
  const lastCode = await db.authEmailLog.findFirst({
    where: { email, kind: "code" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return db.authEmailLog.count({
    where: { email, kind: "verify_fail", createdAt: { gte: lastCode?.createdAt ?? ago(CODE_MINUTES * 60 * 1000) } },
  });
}

export function noteWrongCode({ email, ip }) {
  return db.authEmailLog.create({ data: { email, ip, kind: "verify_fail" } });
}

// Checks the code the person typed with the given Supabase client (the website passes one that keeps the session in
// cookies, the phone app one that hands the session back). Wrong tries are counted per email.
// Returns { ok: true, authUser, session } or { error: "invalid" | "locked" | "rate" | "wrong", message }.
export async function verifyEmailCode(supabase, { email, code, ip }) {
  const mail = emailSchema.safeParse(email);
  const token = String(code ?? "").replace(/\s+/g, "");
  if (!mail.success || token.length !== CODE_LENGTH || !/^\d+$/.test(token)) {
    return { error: "invalid", message: `Enter the ${CODE_LENGTH}-digit code from the email.` };
  }
  if ((await wrongCodeCount(mail.data)) >= MAX_WRONG_CODES) {
    return { error: "locked", message: "Too many wrong codes. Request a new code and try again." };
  }

  // The review account's fixed code: a real one-time code is made behind the scenes and used, so the session is a normal one.
  const fixed = reviewCode(mail.data);
  if (fixed && sameCode(token, fixed) && (await reviewStudent(mail.data))) {
    const { data } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email: mail.data });
    const otp = data?.properties?.email_otp;
    const signedIn = otp ? await supabase.auth.verifyOtp({ email: mail.data, token: otp, type: "email" }) : null;
    if (signedIn && !signedIn.error && signedIn.data?.user) return { ok: true, authUser: signedIn.data.user, session: signedIn.data.session };
  }

  let result = await supabase.auth.verifyOtp({ email: mail.data, token, type: "email" });
  // A brand-new account's first code is a signup confirmation on some project settings.
  if (result.error) result = await supabase.auth.verifyOtp({ email: mail.data, token, type: "signup" });
  if (result.error) result = await supabase.auth.verifyOtp({ email: mail.data, token, type: "magiclink" });

  if (result.error || !result.data?.user) {
    await noteWrongCode({ email: mail.data, ip });
    const limited = result.error?.status === 429;
    return {
      error: limited ? "rate" : "wrong",
      message: limited ? "Too many attempts. Please wait a few minutes and try again." : "That code is wrong or has expired. Check the code, or request a new one.",
    };
  }
  return { ok: true, authUser: result.data.user, session: result.data.session };
}
