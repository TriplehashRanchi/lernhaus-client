// Sends one test email through Plunk, to check the key and the sender's domain.
//   node --env-file=.env.plunk.local scripts/send-test-email.mjs you@example.com
const { PLUNK_API_URL, PLUNK_API_KEY, PLUNK_FROM_EMAIL, PLUNK_FROM_NAME } = process.env;
const to = process.argv[2];

if (!to || !PLUNK_API_URL || !PLUNK_API_KEY || !PLUNK_FROM_EMAIL) {
  console.error("Needs an address to send to, and PLUNK_API_URL, PLUNK_API_KEY and PLUNK_FROM_EMAIL.");
  process.exit(1);
}

const res = await fetch(`${PLUNK_API_URL.replace(/\/+$/, "")}/v1/send`, {
  method: "POST",
  headers: { Authorization: `Bearer ${PLUNK_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    to,
    from: PLUNK_FROM_EMAIL,
    name: PLUNK_FROM_NAME,
    subject: "Test email from Astrohealer Prammit",
    body: "<p>This is a test email. If you can read it, sending through Plunk works.</p>",
  }),
  signal: AbortSignal.timeout(20_000),
});
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
