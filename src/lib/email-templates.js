import { site } from "@/lib/site";
import { CODE_LENGTH } from "@/lib/code-length";
import { LOGO_CID } from "@/lib/email-logo";

// Plain, widely supported HTML (tables and inline styles) plus a text version. The only picture is the attached logo.
// Everything that comes from a user (names, offer titles) is escaped.

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// The deployment's brand colour (customers/<id>/brand.js).
const BRAND = site.colors[600];
const firstName = (name) => String(name ?? "").trim().split(/\s+/)[0].slice(0, 40) || "there";

// The picture travels inside the email (sendEmail attaches it), so it shows even when this site is not public.
const logo = () =>
  `<img src="cid:${LOGO_CID}" alt="${esc(site.name)}" width="${site.assets.emailLogo.width}" height="${site.assets.emailLogo.height}" style="display:block;border:0">`;

// The logo on grey, a white card with the message and the sign-off, and a small note underneath.
function layout({ preheader, greeting, body }) {
  const support = site.supportEmail
    ? `<p style="margin:0 0 24px">Need help? Write to <a href="mailto:${esc(site.supportEmail)}" style="color:#1155cc">${esc(site.supportEmail)}</a></p>`
    : "";
  const social = site.social.length
    ? `<tr><td style="border-top:1px solid #e2e8f0;padding-top:20px;font-size:13px">${site.social
        .map((l) => `<a href="${esc(l.url)}" style="color:#475569;text-decoration:none;font-weight:600;margin-right:18px">${esc(l.label)}</a>`)
        .join("")}</td></tr>`
    : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f8fafc;font-family:Verdana,Segoe UI,Arial,sans-serif;color:#334155">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left">
<tr><td style="padding:0 0 28px">${logo()}</td></tr>
<tr><td style="background:#ffffff;padding:32px 24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font-size:15px;line-height:1.7">
<p style="margin:0 0 24px;font-size:18px;font-weight:700;color:#111827">${esc(greeting)}</p>
${body}
<div style="margin-top:24px">${support}<p style="margin:0 0 24px">Thank you,<br><strong>Team ${esc(site.name)}</strong></p></div>
</td></tr>
${social}
</table>
</td></tr>
<tr><td style="padding:20px 24px;font-size:12px;color:#8a8a8a">You have received this email because it contains important information about your ${esc(site.name)} account.</td></tr>
</table>
</td></tr></table></body></html>`;
}

const button = (href, label) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px">${esc(label)}</a>`;

// The sign-in code.
export function loginCodeEmail({ code, minutes, name }) {
  const greeting = `Hey ${firstName(name)}!`;
  return {
    subject: `${code} is your ${site.name} login code`,
    text: `${greeting}\n\nYour ${site.name} login code is ${code}.\n\nIt works once and expires in ${minutes} minutes. If you did not ask for it, you can ignore this email.`,
    html: layout({
      preheader: `Your login code is ${code}`,
      greeting,
      body: `<p style="margin:0 0 24px">Your One Time Password (OTP) is <strong style="font-size:20px;letter-spacing:2px;color:#111827">${esc(code)}</strong></p>
<p style="margin:0 0 24px">It works once and expires in ${esc(minutes)} minutes if not used.</p>
<p style="margin:0">If you did not ask for it, you can ignore this email.</p>`,
    }),
  };
}

// Receipt for a purchase or a free registration, with a button to log in and start learning. loginUrl is null for a
// payment page (an offer with no courses): there is nothing to learn, so the receipt has no button.
export function accessEmail({ name, offerTitle, creatorName, amountLabel, paid, when, reference, loginUrl }) {
  const heading = paid ? "Payment received" : "You're registered";
  const subject = paid ? `Your receipt for ${offerTitle}` : `You're in: ${offerTitle}`;
  const first = firstName(name);
  const next = loginUrl
    ? `Log in with this email address to start learning:\n${loginUrl}\n\nYou will get a ${CODE_LENGTH}-digit code by email each time you log in.`
    : "Keep this email as your receipt.";
  return {
    subject,
    text: `Hi ${first},\n\n${heading}.\n\nOffer: ${offerTitle}\nBy: ${creatorName}\nAmount: ${amountLabel}\nDate: ${when}\nReference: ${reference}\n\n${next}`,
    html: layout({
      preheader: `${heading} for ${offerTitle}`,
      greeting: `Hey ${first}!`,
      body: `<p style="margin:0 0 16px;font-size:20px;font-weight:600;color:#111827">${esc(heading)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#f8fafc;border-radius:12px;padding:16px;font-size:14px">
<tr><td style="color:#656565;padding:3px 0">Offer</td><td align="right" style="padding:3px 0;font-weight:600">${esc(offerTitle)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">By</td><td align="right" style="padding:3px 0">${esc(creatorName)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">Amount</td><td align="right" style="padding:3px 0">${esc(amountLabel)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">Date</td><td align="right" style="padding:3px 0">${esc(when)}</td></tr>
<tr><td style="color:#656565;padding:3px 0">Reference</td><td align="right" style="padding:3px 0;font-family:Consolas,Menlo,monospace;font-size:12px">${esc(reference)}</td></tr>
</table>
${
        loginUrl
          ? `<p style="margin:0 0 20px">${button(loginUrl, "Log in and start learning")}</p>
<p style="margin:0;color:#475569;font-size:13px">Log in with this email address. We send a ${CODE_LENGTH}-digit code by email each time, so there is no password to remember.</p>`
          : `<p style="margin:0;color:#475569;font-size:13px">Keep this email as your receipt.</p>`
      }`,
    }),
  };
}

// Tells someone a creator added them to their team, with a button to sign in to the dashboard.
export function teamInviteEmail({ schoolName, loginUrl }) {
  return {
    subject: `${schoolName} added you to their team on ${site.name}`,
    text: `${schoolName} added you to their team on ${site.name}, so you can help run their school.\n\nLog in with this email address to open their dashboard:\n${loginUrl}\n\nYou will get a ${CODE_LENGTH}-digit code by email each time you log in. If you weren't expecting this, you can ignore this email.`,
    html: layout({
      preheader: `${schoolName} added you to their team`,
      greeting: "You're on the team",
      body: `<p style="margin:0 0 20px"><strong>${esc(schoolName)}</strong> added you to their team on ${esc(site.name)}, so you can help run their school.</p>
<p style="margin:0 0 20px">${button(loginUrl, "Open the dashboard")}</p>
<p style="margin:0;color:#475569;font-size:13px">Log in with this email address. We send a ${CODE_LENGTH}-digit code by email each time, so there is no password to remember. If you weren't expecting this, you can ignore this email.</p>`,
    }),
  };
}
