import path from "node:path";
import nodemailer from "nodemailer";
import { site } from "@/lib/site";
import { isDemoEmail } from "@/lib/demo/constants";
import { LOGO_CID } from "@/lib/email-logo";

// Sends email through any SMTP server, configured with environment variables:
//   SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASS, SMTP_FROM
// Nothing here throws: email is never allowed to break a purchase or a sign-in.

function settings() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) return null;
  return {
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    user: SMTP_USER,
    // Gmail shows app passwords in groups of four letters; the spaces are not part of the password.
    pass: SMTP_PASS.replace(/\s+/g, ""),
    from: SMTP_FROM.includes("<") ? SMTP_FROM : `${site.name} <${SMTP_FROM}>`,
  };
}

let cached = null;
function transportFor(s) {
  const key = `${s.host}:${s.port}:${s.user}`;
  if (cached?.key !== key) {
    cached = {
      key,
      transport: nodemailer.createTransport({
        host: s.host,
        port: s.port,
        secure: s.port === 465,
        auth: { user: s.user, pass: s.pass },
        connectionTimeout: 15_000,
        greetingTimeout: 15_000,
        socketTimeout: 20_000,
      }),
    };
  }
  return cached.transport;
}

// The logo file, attached to every email whose HTML shows it.
const logoFor = (html) =>
  html?.includes(`cid:${LOGO_CID}`)
    ? { attachments: [{ filename: "logo.png", path: path.join(process.cwd(), "public", "brand", "text-logo-for-light-background.png"), cid: LOGO_CID }] }
    : {};

export function emailConfigured() {
  return settings() !== null;
}

// "AcademyPilot <hello@x.com>" -> "hello@x.com"
const addressIn = (from) => /<([^>]+)>/.exec(from)?.[1] ?? from;

// Returns { ok: true } or { ok: false, error }. The error is for logs and tests, never for buyers.
// Demo addresses are never mailed: that counts as done ({ ok: true, skipped }), not as a failure,
// so the fake students of the demo school are not retried or counted against real creators.
//   fromName: shown as the sender's name (the address stays the platform's)
//   replyTo:  where replies go        headers: extra headers such as List-Unsubscribe
export async function sendEmail({ to, subject, text, html, fromName, replyTo, headers }) {
  if (isDemoEmail(to)) return { ok: true, skipped: "demo address" };
  const s = settings();
  if (!s) {
    console.error("sendEmail skipped: SMTP is not configured");
    return { ok: false, error: "not configured" };
  }
  try {
    const from = fromName ? { name: fromName, address: addressIn(s.from) } : s.from;
    await transportFor(s).sendMail({ from, to, subject, text, html, ...(replyTo ? { replyTo } : {}), ...(headers ? { headers } : {}), ...logoFor(html) });
    return { ok: true };
  } catch (e) {
    // Log the reason, never the recipient or the message.
    console.error("sendEmail failed:", e?.code ?? "", e?.responseCode ?? "", String(e?.message ?? e).split("\n")[0]);
    return { ok: false, error: e?.code ?? "send failed" };
  }
}
