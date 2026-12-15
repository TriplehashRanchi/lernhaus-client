import path from "node:path";
import nodemailer from "nodemailer";
import { site, hasFeature } from "@/lib/site";
import { isDemoEmail } from "@/lib/demo/constants";
import { LOGO_CID } from "@/lib/email-logo";

// Sends email through Plunk's HTTP API or any SMTP server, chosen by environment variables:
//   Plunk: PLUNK_API_URL, PLUNK_API_KEY (the secret sk_ key), PLUNK_FROM_EMAIL, PLUNK_FROM_NAME (optional)
//   SMTP:  SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASS, SMTP_FROM
// Plunk is used only by a customer whose brand.js lists the "plunk-email" feature (Astrohealer), and only when
// its variables are set; every other customer, AcademyPilot included, sends over SMTP even if PLUNK_* leaks in.
// Nothing here throws: email is never allowed to break a purchase or a sign-in.

function plunkSettings() {
  if (!hasFeature("plunk-email")) return null;
  const { PLUNK_API_URL, PLUNK_API_KEY, PLUNK_FROM_EMAIL, PLUNK_FROM_NAME } = process.env;
  if (!PLUNK_API_URL || !PLUNK_API_KEY || !PLUNK_FROM_EMAIL) return null;
  return {
    url: `${PLUNK_API_URL.replace(/\/+$/, "")}/v1/send`,
    key: PLUNK_API_KEY,
    from: PLUNK_FROM_EMAIL,
    name: PLUNK_FROM_NAME || site.name,
  };
}

// Plunk takes no inline pictures, so the logo is loaded from the site instead of being attached.
const withHostedLogo = (html) =>
  html?.replaceAll(`cid:${LOGO_CID}`, `${(process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "")}/${site.assets.emailLogo.file}`);

async function sendWithPlunk(p, { to, subject, text, html, fromName, replyTo, headers }) {
  const res = await fetch(p.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      to,
      subject,
      body: withHostedLogo(html) ?? text,
      from: p.from,
      name: fromName || p.name,
      ...(replyTo ? { reply: replyTo } : {}),
      ...(headers ? { headers } : {}),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.ok) return { ok: true };
  const problem = await res.json().catch(() => null);
  console.error("sendEmail failed: Plunk", res.status, String(problem?.message ?? problem?.error?.message ?? "").split("\n")[0]);
  return { ok: false, error: `plunk ${res.status}` };
}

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
    ? { attachments: [{ filename: "logo.png", path: path.join(process.cwd(), "public", site.assets.emailLogo.file), cid: LOGO_CID }] }
    : {};

export function emailConfigured() {
  return plunkSettings() !== null || settings() !== null;
}

// "School <hello@x.com>" -> "hello@x.com"
const addressIn = (from) => /<([^>]+)>/.exec(from)?.[1] ?? from;

// Returns { ok: true } or { ok: false, error }. The error is for logs and tests, never for buyers.
// Demo addresses are never mailed: that counts as done ({ ok: true, skipped }), not as a failure,
// so the fake students of the demo school are not retried or counted against real creators.
//   fromName: shown as the sender's name (the address stays the platform's)
//   replyTo:  where replies go        headers: extra headers such as List-Unsubscribe
export async function sendEmail({ to, subject, text, html, fromName, replyTo, headers }) {
  if (isDemoEmail(to)) return { ok: true, skipped: "demo address" };
  const plunk = plunkSettings();
  const s = plunk ? null : settings();
  if (!plunk && !s) {
    console.error("sendEmail skipped: neither Plunk nor SMTP is configured");
    return { ok: false, error: "not configured" };
  }
  try {
    if (plunk) return await sendWithPlunk(plunk, { to, subject, text, html, fromName, replyTo, headers });
    const from = fromName ? { name: fromName, address: addressIn(s.from) } : s.from;
    await transportFor(s).sendMail({ from, to, subject, text, html, ...(replyTo ? { replyTo } : {}), ...(headers ? { headers } : {}), ...logoFor(html) });
    return { ok: true };
  } catch (e) {
    // Log the reason, never the recipient or the message.
    console.error("sendEmail failed:", e?.code ?? "", e?.responseCode ?? "", String(e?.message ?? e).split("\n")[0]);
    return { ok: false, error: e?.code ?? "send failed" };
  }
}
