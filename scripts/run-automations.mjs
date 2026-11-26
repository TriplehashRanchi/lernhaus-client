// Runs the automatic-email check once on a local or live site, the way the scheduler does:
//   npm run automations
const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
if (!process.env.CRON_SECRET) {
  console.error("CRON_SECRET is not set in .env.local");
  process.exit(1);
}
try {
  const res = await fetch(`${base}/api/cron/automations`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  console.log(res.status, await res.text());
  process.exit(res.ok ? 0 : 1);
} catch (e) {
  console.error(`Could not reach ${base}. Is the site running?`, e.cause?.code ?? e.message);
  process.exit(1);
}
