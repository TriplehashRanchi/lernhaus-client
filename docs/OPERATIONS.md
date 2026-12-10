# Running the platform: safety nets and routines

What keeps the platform safe once real people and real money are involved.

This page is about AcademyPilot itself (on Vercel). White-label academies run on Coolify, one project per
customer: see the team guide, [white-label/README.md](white-label/README.md).

## Hosting (Vercel)

`vercel.json` puts the server in Mumbai (`bom1`, next to the database) and schedules the checks below:
unfinished orders every 10 minutes, automatic emails every 15 and the demo school reset once a night. Vercel sends the `CRON_SECRET` header
itself once that variable is set in the project. Schedules this frequent need the Pro plan (the free plan
refuses the deployment, and is for non-commercial use only). On another host, delete `vercel.json` and use
any scheduler as described below.

`npm install` runs `prisma generate` (the `postinstall` script), so a build always has database code that
matches the schema. Database changes are applied by `prisma migrate deploy` with the live `DATABASE_URL`
and `DIRECT_URL`. On Coolify (AcademyPilot and every academy) the app's **post-deployment command** is
`npx prisma migrate deploy`, so each deploy applies them itself; the log shows "Executing post-deployment
command". Elsewhere, run it yourself before the new version goes live. Keep migrations additive (new tables
and columns), because the old version still runs for the minute before the new one starts.

Vercel accepts at most 4.5 MB in one request. Pictures that are sent together (community posts, certificate
logo and signatures) are made smaller in the browser first; lesson files and videos go straight to storage.

## The database lock

Supabase offers tables over a web API to the publishable key, which anyone can read from the site. The app
does not use that API for tables, so row level security is on for every table with no policies. A migration
that adds a table must include `ALTER TABLE "Name" ENABLE ROW LEVEL SECURITY;` (a test fails otherwise).
After setting up a new Supabase project, open Advisors > Security: there should be no errors.

## 1. Unfinished orders (scheduled check)

A student can pay while their browser closes, and Razorpay's webhook can be missed. The order
then stays "Unpaid" although the money was taken. `/api/cron/reconcile-orders` asks Razorpay
about every unpaid order that is older than 5 minutes (and younger than 7 days), and completes the
ones that were paid. It uses the same exactly-once code as the webhook, so running it often is safe.

Set up:
1. Put a long random string in `CRON_SECRET` (for example `openssl rand -hex 32`).
2. Make a scheduler call the address every 10 to 15 minutes with the header
   `Authorization: Bearer <CRON_SECRET>`. Any of these works: the host's own cron (for example
   Vercel Cron on a paid plan), GitHub Actions on a schedule, or a free service such as cron-job.org.
3. Try it once: the answer looks like `{"ok":true,"checked":0,"completed":0,"failed":0}`.
   `completed` above 0 means a missed payment was just rescued. A wrong or missing secret gives 401.

## Automatic emails (scheduled check)

The creators' automatic emails that depend on time (drop-off reminder, not started, come back, course completed) are
sent by `/api/cron/automations`. Schedule it every 15 minutes, with the same header as the unfinished-orders check:
`Authorization: Bearer <CRON_SECRET>`. Running it more often, or twice at once, is harmless: nobody gets the same email twice.
Each run sends at most 100 emails. On your own computer, start the site and run `npm run automations`.

Before real use, switch SMTP to a sending service (Gmail limits how many emails a day it accepts) and set up SPF, DKIM
and DMARC for the sending domain. `NEXT_PUBLIC_SITE_URL` must be the live address: it is used for the links in emails.
Changing `ENCRYPTION_KEY` breaks the "Stop these emails" links already sent.

## Nightly demo reset (scheduled check)

`/api/cron/demo-reset` empties the shared demo school and builds it again (see section 7). `vercel.json` runs it at
`30 21 * * *`, which is 03:00 IST (Vercel schedules in UTC). It needs `CRON_SECRET` like the other scheduled checks: the
scheduler must send `Authorization: Bearer <CRON_SECRET>`, and a wrong or missing secret gives 401. On another host,
call it once a night. Running it twice is harmless, but a call that arrives while a reset is already running fails.

## 2. Rate limits

Counts are kept in the `RateLimitHit` table, so they work the same on every server.

| Action | Limit |
|---|---|
| Starting a checkout | 20 per 10 minutes per internet address, and 10 per hour per email |
| Confirming a payment | 40 per 10 minutes per internet address |
| Login and sign-up codes | 20 per hour per email, 60 per hour per address, 1 per minute per email |
| Requesting a payout | 10 per hour per creator |
| Starting a video upload | 40 per hour per creator |
| File and image uploads | 120 per hour per creator |

If the limit check itself fails, the action is allowed, so a problem here never blocks a customer.
To change a number, edit the `rateLimit({ ... })` call in the action.

## 3. Error pages and monitoring

* Friendly pages exist for "not found" (`src/app/not-found.js`), unexpected errors (`error.js`) and
  a broken page frame (`global-error.js`).
* Errors are sent to Sentry when `SENTRY_DSN` (server) and `NEXT_PUBLIC_SENTRY_DSN` (browser) are set.
  Leave them empty and nothing is sent. To turn it on: create a free Sentry project (platform
  "Next.js"), copy its DSN into both variables, and add an alert rule that emails you on new issues.
  No personal details are attached to reports.

## 4. Backups

The database holds orders, the ledger and payout records, so it has to be backed up.

* On Supabase: Project Settings > Database > Backups. The Pro plan keeps daily backups for 7 days,
  and point-in-time recovery can be added so the database can be restored to any minute.
  The free plan has no backups. Turn this on before real customers arrive.
* Uploaded files (images, PDFs, audio) live on Cloudflare R2. Videos live on Bunny Stream.
  Neither is part of the database backup. Keep the originals of important videos.
* Practise a restore once, on a copy, before you need it: restore the latest backup into a new
  Supabase project, point a local copy of the app at it and check that orders and ledger rows are there.

## 5. Before going live (checklist)

- [ ] `CRON_SECRET` set and the scheduled checks running (Vercel > Settings > Cron Jobs)
- [ ] `NEXT_PUBLIC_SITE_URL` set to the live address and `PAYOUT_HOLD_DAYS` back to 7
- [ ] Supabase Advisors > Security shows no errors
- [ ] Sentry DSNs set and a test error received
- [ ] Supabase backups on (Pro plan), restore tried once
- [ ] Razorpay live keys, and the webhook pointing at `/api/webhooks/razorpay` with events
      `payment.captured`, `order.paid` and `refund.processed`
- [ ] Bunny: the live domain added under Allowed Domains
- [ ] R2: the live site address added to the private bucket's CORS rule; a custom domain for the public bucket (instead of r2.dev)
- [ ] Supabase Auth: Site URL and redirect URLs set to the live domain; email code length 6
- [ ] `ADMIN_EMAILS` set to the real admin address
- [ ] Demo (section 7): no creator or offer on the links `demo` or `academy-demo` before deploying; the Razorpay
      test keys and test-mode webhook set, with a secret different from the live one; **Reset demo** pressed once
      after deploying; the demo smoke test passed

## 6. Tests

`npm test` runs the automated tests. They start their own temporary Postgres (with every migration
applied), so they never touch the real database, and they replace Razorpay, email and Supabase
account creation with stand-ins. `npm run test:watch` re-runs them while you edit.

| File | What it protects |
|---|---|
| `tests/money/orders.test.js` | Paid orders: 5% / 95% split, access, 7-day hold, exactly-once completion, refunds |
| `tests/money/payouts.test.js` | Payout requests: ₹500 minimum, verified details, no double payout, admin pay / reject |
| `tests/money/reconcile.test.js` | The missed-payment check |
| `tests/money/rate-limit.test.js` | Rate limits |
| `tests/rules/database-lock.test.js` | Every table is closed to Supabase's public web API |
| `tests/rules/access-and-safety.test.js` | Drip unlocking, upload rules, link and text cleaning, encryption, PAN / IFSC checks |

There is no automatic run on GitHub for now: run `npm test` (and `npm run lint`) before you deploy.

On Windows, run the tests from a terminal whose path starts with a capital drive letter
(`D:\GitHub\...`); a lowercase `d:` makes Vitest load itself twice and every test fails to start.

## 7. Demo account

A shared demo school on the live site for showing the platform to buyers. Everyone who opens `/demo`
lands in the same school, so it is reset every night and whenever you press **Reset demo** in `/admin`.
It never sends email: the demo accounts live on `demo.invalid`, an address that cannot receive mail.

**Settings** (Vercel > Settings > Environment Variables, and `.env.local` for local runs):

| Variable | What it is |
|---|---|
| `RAZORPAY_TEST_KEY_ID`, `RAZORPAY_TEST_KEY_SECRET` | Razorpay **test mode** keys (`rzp_test_...`). Only orders for the demo school use them, so no real money moves. |
| `RAZORPAY_TEST_WEBHOOK_SECRET` | The secret of a second webhook created in Razorpay's **test mode**. |
| `CRON_SECRET` | Also protects the nightly reset (`/api/cron/demo-reset`, see "Nightly demo reset" above), like the other scheduled checks. |

**Setting it up (first deploy).**

1. Before deploying, check that no creator or offer already uses the links `demo` or `academy-demo` (they are
   now reserved). In the Supabase SQL editor:
   `SELECT slug FROM "Creator" WHERE slug IN ('demo', 'academy-demo');` and
   `SELECT "creatorId", slug FROM "Offer" WHERE slug IN ('demo', 'academy-demo');`
   A creator or offer already there keeps its link and can still be saved, but a reset refuses to run while a
   real creator holds `academy-demo`: ask them to change it first.
2. Set the settings above. Without `CRON_SECRET` the nightly reset never runs.
3. Deploy, run `prisma migrate deploy`, then press **Reset demo** in `/admin` once. Until then `/demo` says the demo
   is being set up.
4. Smoke test, on the live site:
   1. Supabase accepts the demo addresses: **Reset demo** finishes and **Enter demo** signs you in (it uses
      `createUser` and `generateLink` for `@demo.invalid`). If Supabase refuses that domain, change
      `DEMO_EMAIL_DOMAIN` in `src/lib/demo/constants.js` to `demo.example.com`, deploy and reset again.
   2. Two **Enter demo** clicks from two different browsers within a minute both get in.
   3. A purchase in the demo school with Razorpay's test card completes, through the test-mode webhook (the order
      shows "Test" in `/admin/orders`).
   4. The test and live webhook secrets are different (see below).
   5. The host overwrites `X-Forwarded-For` with the visitor's real address, so the rate limits on
      `/demo` and checkout cannot be dodged by sending a made-up one.

If a reset stops with a message that starts with `content.js:`, fix that line of `src/lib/demo/content.js` and deploy:
the check runs before anything is deleted, so the demo school stays as it was until then.

**Razorpay test-mode webhook.** In the Razorpay dashboard switch to Test Mode, then Account & Settings >
Webhooks and add a webhook with the same URL as the live one (`https://YOUR-DOMAIN/api/webhooks/razorpay`),
the same events (`payment.captured`, `order.paid`, `refund.processed`) and its own secret. Put that secret
in `RAZORPAY_TEST_WEBHOOK_SECRET`. It must be different from the live `RAZORPAY_WEBHOOK_SECRET`: the
webhook decides live or test by which secret verifies the call, so identical secrets would treat test
payments as live and ignore them. The route accepts a payload signed with either secret and handles it in
the matching mode. Pay in the demo with Razorpay's test cards or UPI id `success@razorpay`.

**Sample media.** The demo's videos and files are uploaded once and shared by every reset. Put them in a
folder, with the file name (without extension) as the name the demo uses, and run:

```
node --env-file=.env.local scripts/demo-upload-media.mjs path/to/folder
```

* Videos (`.mp4 .mov .webm`) go to Bunny Stream. The script waits for Bunny to process each one to read its length.
* Images go to both R2 buckets (the public one for school, course and offer pictures, the private one so they also
  work as lesson images) and every other file to the private bucket, under `demo-samples/<file name>`. An image
  uploaded by an older version of the script is listed as `"bucket": "public"` and only works as a picture; to make
  it work as a lesson image too, remove its entry from `sample-media.json` and run the script again.
* The result is merged into `src/lib/demo/sample-media.json`. Commit that file and deploy. Running the script again
  skips names that are already listed; to replace one, delete its entry (and the file on Bunny / R2) first.
* It needs the Bunny and R2 settings from `.env.local` (`BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`,
  `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`).
* The sample videos and everything under `demo-samples/` are protected: deleting a lesson or resetting the
  demo never deletes them. Real creators' files are deleted exactly as before.

**Resetting.** Press **Reset demo** in `/admin` (owner only) before a call. A nightly check at 03:00 IST does the
same. A reset that stops half way can simply be run again.
