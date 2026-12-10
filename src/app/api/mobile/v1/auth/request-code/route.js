import { emailSchema } from "@/lib/validation";
import { emailConfigured } from "@/lib/email";
import { CODE_LENGTH } from "@/lib/code-length";
import { requestLoginCode } from "@/lib/login-code";
import { fail, ipOf, json, readJson } from "@/lib/mobile-api";
import { noAccountMessage } from "@/lib/no-account";

// POST { email }: emails a sign-in code, like the login page. Only for accounts that already exist: an unknown address
// gets no email and a 404 saying so. Buying and signing up happen on the website.
export async function POST(request) {
  const body = await readJson(request);
  const mail = emailSchema.safeParse(body.email);
  if (!mail.success) return fail(mail.error.issues[0].message, 400, { code: "invalid" });
  if (!emailConfigured()) return fail("Sign-in is not available right now. Please try again later.", 503, { code: "not_configured" });
  try {
    const result = await requestLoginCode({ email: mail.data, intent: "login", ip: ipOf(request) });
    if (result.error === "wait") return fail(`Please wait ${result.waitSeconds} seconds before asking for another code.`, 429, { code: "wait", retryAfter: result.waitSeconds });
    if (result.error === "limit") return fail("Too many codes were requested. Please try again later.", 429, { code: "rate" });
    if (result.error === "no_account") return fail(noAccountMessage(), 404, { code: "no_account" });
    if (result.error) return fail("We could not send the code. Please try again.", 502, { code: "failed" });
    return json({ ok: true, resendIn: result.resendIn, codeLength: CODE_LENGTH });
  } catch (error) {
    console.error("mobile request-code failed", error);
    return fail("We could not send the code. Please try again.", 500, { code: "failed" });
  }
}
