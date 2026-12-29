# Every setting the app reads

The complete list of environment variables, for an academy (white-label customer) and for AcademyPilot
(the marketplace). Set them in Coolify: the project > the app > **Environment Variables**.

How to read the table:
- **Needed:** `Academy` = every academy needs it; `Marketplace` = only AcademyPilot; `Optional` = works without.
- **Build:** ✓ means the value is baked in when the app is built. In Coolify tick **Build Variable** (we tick it
  on every variable anyway, which is harmless) and after changing it use **Redeploy**, never just Restart.
  Unticked ones only need a Restart, but Redeploy is always safe.
- Values in `<angle brackets>` are per customer. Never commit real values to the repo.

If something is missing the app mostly keeps working and switches the feature off (no videos, no uploads, no
emails). The symptoms are listed at the end of this page.

## Copy, change or make new: the short version

When setting up a new academy, open an existing academy's app in Coolify (e.g. Astrohealer's) next to the new
one. Every variable falls in one of three groups:

**Copy as is (the same for every academy):**

| Variable | Why it is the same |
|---|---|
| `NEXT_PUBLIC_LOGIN_CODE_LENGTH` = `6` | Our Supabase setup always uses 6-digit codes. |
| `NEXT_PUBLIC_GOOGLE_AUTH` = `false` | Academies sign in with email codes only. |
| `ADMIN_EMAILS` | Our own support email(s). |
| `REVIEW_ACCOUNT_EMAIL`, `REVIEW_ACCOUNT_CODE` | The same sign-in for Apple and Google reviewers in every customer's app. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | One shared SES SMTP login for all academies. |
| `R2_ACCOUNT_ID` | Our one Cloudflare account. |

**Change to this customer's value (same name, different value):**

| Variable | Change to |
|---|---|
| `NEXT_PUBLIC_CUSTOMER` | their folder name |
| `ACADEMY_OWNER_EMAIL` | the owner's email (ours while testing) |
| `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL` | their academy address |
| `SMTP_FROM` | `<Their name> <no-reply@<their-domain>>` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | from **their** Supabase service |
| `DATABASE_URL`, `DIRECT_URL` | **their** Supabase database (password and service id) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | **their** Razorpay account's keys |
| `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_KEY` | **their** Bunny library (each library has its own id and keys) |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | the R2 API token made for **their** buckets |
| `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`, `R2_PUBLIC_URL` | **their** buckets and **their** public bucket's address |

**Make new, never copy (random secrets):**

| Variable | How |
|---|---|
| `ENCRYPTION_KEY` | `openssl rand -hex 32` |
| `CRON_SECRET` | `openssl rand -hex 24` |
| `RAZORPAY_WEBHOOK_SECRET` | `openssl rand -hex 24`, and type the same into their Razorpay webhook |

**Leave out on academies:** `RAZORPAY_TEST_*`, `PLATFORM_COMMISSION_PERCENT`, `PAYOUT_HOLD_DAYS`, `MIN_PAYOUT_INR`,
`NEXT_DIST_DIR`.

**Exception right now (December 2026):** Astrohealer's test deployment borrows AcademyPilot's Bunny library,
R2 buckets and Razorpay test keys, so we could test before making its own. Its own library, buckets and
Razorpay keys replace them before it goes live. Until then, Astrohealer's test address must also be in
AcademyPilot's Bunny "Allowed referrers" and in the `lms-bucket-private` CORS rule.

## 1. Which customer this is

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_CUSTOMER` | Academy | ✓ | Picks the folder `customers/<id>/`: name, logo, colours, policies, academy mode. Unset means AcademyPilot. A name that has no folder stops the build ("Unknown customer"). | The folder name in the repo. | `astrohealer` |
| `ACADEMY_OWNER_EMAIL` | Academy | | The one email that owns the school. Their first sign-in creates the school from the folder. Only matters while no school exists: changing it later does not move an existing school (see README, "Owner email"). This email always gets a sign-in code, even before it has an account. | The customer (the owner's email). While testing, our own email. | `owner@their-domain.in` |
| `ADMIN_EMAILS` | Optional | | Comma-separated emails that see `/admin` (our support view). On an academy, set it to our support email so we can help them. Never the customer's email. | Us. | `support@hashboard.in` |
| `REVIEW_ACCOUNT_EMAIL` | With a mobile app | | The email Apple and Google reviewers sign in with. Nothing to set up: the account is made at the first sign-in and gets every published course (on AcademyPilot, the demo school's). Must never be an owner's, team member's or admin's email. | Copy from an existing academy. | `app-review@our-domain` |
| `REVIEW_ACCOUNT_CODE` | With a mobile app | | Its fixed code, as many digits as `NEXT_PUBLIC_LOGIN_CODE_LENGTH`. It opens every customer's courses, so give it only to the stores. If it leaks, change it on every customer and in both store listings. | Copy from an existing academy. | `######` |

## 2. Addresses

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Academy | ✓ | The site's own address, used for sign-in returns and video player origin in the phone app. | The app's domain in Coolify. No trailing `/`. | `https://learn.their-domain.in` |
| `NEXT_PUBLIC_SITE_URL` | Academy | ✓ | The address put in links inside emails (receipts, course emails). Same as above. | Same. | `https://learn.their-domain.in` |

While testing on Coolify's generated address, use that address (it starts with `http://`). When the real domain
is connected, change both and Redeploy.

## 3. Database and sign-in (their Supabase service)

All from the customer's own Supabase service in the same Coolify project: the service > **Environment Variables**.

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Academy | ✓ | Supabase's gateway: sign-in and live updates. | The service's `supabase-kong` address (Coolify shows it on the service page); later `https://api.<their-domain>`. No trailing `/`. | `http://supabasekong-<service id>.187.127.142.231.sslip.io` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Academy | ✓ | Public key for the browser. Safe to be seen. | Service variable `SERVICE_SUPABASEANON_KEY`. A long text starting `eyJ`. | `eyJhbGciOi...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Academy | | Server-only key that creates accounts after a purchase and sign-in codes. Never in the browser, never shared. | Service variable `SERVICE_SUPABASESERVICE_KEY`. Starts `eyJ`. | `eyJhbGciOi...` |
| `DATABASE_URL` | Academy | | Where the app's data lives. | `postgresql://postgres:<SERVICE_PASSWORD_POSTGRES>@supabase-db-<service id>:5432/postgres`. The service id is in the service's address bar in Coolify. Needs "Connect to Predefined Network" on the service. | `postgresql://postgres:Abc123...@supabase-db-taf3gaqaa6jw2t9drequobqd:5432/postgres` |
| `DIRECT_URL` | Academy | | Used by migrations. | On our own Supabase: exactly the same as `DATABASE_URL`. (On hosted Supabase it is the non-pooled address.) | same as above |
| `NEXT_PUBLIC_LOGIN_CODE_LENGTH` | Academy | ✓ | Digits in the sign-in code. Must equal `GOTRUE_MAILER_OTP_LENGTH` in the Supabase service (our compose file sets 6). | Always `6`. | `6` |
| `NEXT_PUBLIC_GOOGLE_AUTH` | Academy | ✓ | Shows "Sign in with Google". Academies use email codes only. | Always `false` on academies. | `false` |

If the database password contains anything other than letters and digits, it must be URL-encoded in the address
(e.g. `@` becomes `%40`). Coolify's generated passwords are letters and digits.

## 4. Secrets the app makes for itself

New random values per customer. Never reuse another customer's.

| Variable | Needed | Build | What it does | How to make one | Example |
|---|---|---|---|---|---|
| `ENCRYPTION_KEY` | Academy | | Encrypts stored secrets and signs receipt and unsubscribe links. Exactly 64 hex characters. **Never change it once the academy is live** (old links and stored secrets stop working). | `openssl rand -hex 32`, or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | `bf18...afaea` (64 chars) |
| `CRON_SECRET` | Academy | | Password for the scheduled tasks (section 9). | `openssl rand -hex 24` | `6b9b...c8e2` |

## 5. Payments (the customer's own Razorpay account)

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `RAZORPAY_KEY_ID` | Academy | | The key shown to the payment window. `rzp_test_...` while testing, `rzp_live_...` after Razorpay approves them. | Customer's Razorpay dashboard > Account & Settings > API Keys > Generate. | `rzp_test_TB0Q...` |
| `RAZORPAY_KEY_SECRET` | Academy | | Server-only secret that goes with the key id. Shown once when generated. | Same place, same time. | `e1kJ...` |
| `RAZORPAY_WEBHOOK_SECRET` | Academy | | Proves webhook calls come from Razorpay. Any long random string, typed into Razorpay too. | Make one (`openssl rand -hex 24`), then Razorpay > Webhooks > Add: URL `https://<academy-domain>/api/webhooks/razorpay`, events `payment.captured`, `order.paid`, `refund.processed`, this secret. Test mode and live mode each need their own webhook. | `9f3c...` |
| `RAZORPAY_TEST_KEY_ID`, `RAZORPAY_TEST_KEY_SECRET`, `RAZORPAY_TEST_WEBHOOK_SECRET` | Marketplace | | Only for AcademyPilot's demo school. **Leave empty on academies.** | | |

On an academy the money goes straight into the customer's Razorpay; we take no commission. Purchases are confirmed
in the browser, so they work even before the webhook is set up; the webhook catches people who close the window
mid-payment.

## 6. Email (our AWS SES)

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `SMTP_HOST` | Academy | | Mail server. Without the four `SMTP_` values below **nobody can sign in** (sign-in codes are emails). | SES > SMTP settings > SMTP endpoint. | `email-smtp.ap-south-1.amazonaws.com` |
| `SMTP_PORT` | Academy | | `587` (STARTTLS) or `465` (SSL). The app picks the right mode from the port. | | `587` |
| `SMTP_USER` | Academy | | SMTP username. | Our shared `academies-smtp` SES SMTP user (password manager). | `AKIA...` |
| `SMTP_PASS` | Academy | | SMTP password. Spaces are ignored (so a Gmail app password can be pasted as shown). | Same. | |
| `SMTP_FROM` | Academy | | Who mail comes from. Either `Name <address>` or just the address (then the academy's name is used). The domain must be verified in SES. | `<Their name> <no-reply@<their-domain>>` | `Astrohealer Prammit <no-reply@astrohealerprammit.in>` |

`SMTP_SECURE` is not read by the app (the port decides); it does no harm if present.

### Plunk instead of SMTP

Every deployment, the marketplace included, can send through our Plunk (`plunk.hashboard.in`) instead. When the first three variables below are set,
the app uses Plunk and ignores `SMTP_*`. Emails sent this way are counted and billed on each school's Usage & billing page;
SMTP emails are not.

| Variable | Needed | What it does | Example |
|---|---|---|---|
| `PLUNK_API_URL` | With Plunk | Plunk's API address. | `https://plunk.hashboard.in/api` |
| `PLUNK_API_KEY` | With Plunk | The project's **secret** key (`sk_`). Never in the repo or the browser. | `sk_...` |
| `PLUNK_FROM_EMAIL` | With Plunk | Sender address. Its domain must be verified in that Plunk project. | `noreply@astrohealerprammit.com` |
| `PLUNK_FROM_NAME` | Optional | Sender name; the academy's name when empty. | `Astrohealer Prammit` |

With Plunk the logo in emails is loaded from `NEXT_PUBLIC_SITE_URL`, so that address must be public.

## 7. Video (our Bunny account, one library per customer)

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `BUNNY_STREAM_LIBRARY_ID` | Academy | | Which Bunny library holds this academy's videos. | Bunny > Stream > the library > API > Video Library ID. | `814254` |
| `BUNNY_STREAM_API_KEY` | Academy | | Server-only key to create and delete videos. | Same page > API Key. | `b984...` |
| `BUNNY_STREAM_TOKEN_KEY` | Academy | | Signs the expiring watch links. | Library > Security > Embed view token authentication (turn on) > Token authentication key. | `245c...` |

Without all three, video lessons cannot be uploaded (the course editor says video is not set up).

## 8. Files and pictures (our Cloudflare R2, two buckets per customer)

| Variable | Needed | Build | What it does | Where the value comes from | Example |
|---|---|---|---|---|---|
| `R2_ACCOUNT_ID` | Academy | | Our Cloudflare account. | R2 overview page, right side, "Account ID". | `1483...bb11` |
| `R2_ACCESS_KEY_ID` | Academy | | R2 API token, access key half. | R2 > Manage R2 API Tokens > Create (Object Read & Write, only this customer's buckets). | `6862...` |
| `R2_SECRET_ACCESS_KEY` | Academy | | The secret half. Shown once. | Same. | |
| `R2_PRIVATE_BUCKET` | Academy | | Lesson PDFs, audio, images. Only through expiring links. Needs the CORS rule (onboarding.md). | The bucket's name. | `astrohealer-private` |
| `R2_PUBLIC_BUCKET` | Academy | | Covers, profile photos, pictures in lesson text. | The bucket's name. | `astrohealer-public` |
| `R2_PUBLIC_URL` | Academy | ✓ | Where public pictures are served from. Pictures from any other address are not shown. No trailing `/`. | The public bucket > Settings > Public access (r2.dev address or custom domain). | `https://pub-5f21....r2.dev` |

## 9. Scheduled tasks

Not variables, but they use `CRON_SECRET`. In Coolify: the app > **Scheduled Tasks** > + Add. They run inside the
app's container, so they call the app on `localhost:3000` and need no domain:

| Name | Frequency (cron) | Command |
|---|---|---|
| `reconcile-orders` | `*/10 * * * *` | `node -e "fetch('http://localhost:3000/api/cron/reconcile-orders',{headers:{authorization:'Bearer '+process.env.CRON_SECRET}}).then(r=>{console.log(r.status);process.exit(r.ok?0:1)})"` |
| `automations` | `*/15 * * * *` | the same with `/api/cron/automations` |

`reconcile-orders` finishes payments whose window was closed early; `automations` sends scheduled course emails.
Academies do **not** get `demo-reset`. A task's runs and output are on the same page: status `200` is good,
`401` means `CRON_SECRET` is wrong or missing.

## 10. Marketplace only (AcademyPilot), and optional

| Variable | Needed | Build | What it does |
|---|---|---|---|
| `PLATFORM_COMMISSION_PERCENT` | Marketplace | | Our cut of each sale (default 5). Ignored on academies (always 0). |
| `PAYOUT_HOLD_DAYS` | Marketplace | | Days before a creator can withdraw a sale (default 7). Not used on academies. |
| `MIN_PAYOUT_INR` | Marketplace | | Smallest withdrawal (default 500). Not used on academies. |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | Optional | `NEXT_PUBLIC_` one ✓ | Error reports to Sentry (server and browser). Off when empty. |
| `SENTRY_ENVIRONMENT`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | Optional | `NEXT_PUBLIC_` one ✓ | Label in Sentry; use the customer id, e.g. `astrohealer`. |
| `ENGAZO_API_KEY` | Optional | | WhatsApp through Engazo (`docs/LMS-INTEGRATION.md`). Each customer needs their own partner key (`ep_live_...`). Secret, server only. WhatsApp shows only when this is set and the customer has `"whatsapp"` in `features`. |
| `ENGAZO_WEBHOOK_SECRET` | With the key | | `whsec_...`, given once when `https://<site>/api/webhooks/engazo` is registered at Engazo. Without it, delivery and approval news does not arrive (the Refresh button still works). |
| `HASHCAL_API_URL` | Optional | | HashCal's API address. Only needed if it is not the default. Booking pages show when the customer has `"hashcal"` in `features`; each school pastes its own HashCal key in Settings. | Us. | `https://calapi.hashboard.in` |
| `NEXT_DIST_DIR` | Never on servers | | Only for building beside a running dev server on a laptop. |

## Settings on the Supabase service (not the app)

The customer's Supabase service > Environment Variables. Everything else there is made by Coolify; leave it.

| Variable | Value |
|---|---|
| `GOTRUE_SITE_URL` | the academy's address, e.g. `https://learn.their-domain.in` |
| `ADDITIONAL_REDIRECT_URLS` | the same followed by `/**`, e.g. `https://learn.their-domain.in/**` |

After changing them: the service > Restart.

## The whole list for a new academy, to copy

Paste into Coolify (the app > Environment Variables > **Developer view**), then fill in each value.

```
NEXT_PUBLIC_CUSTOMER=<id>
ACADEMY_OWNER_EMAIL=
ADMIN_EMAILS=
REVIEW_ACCOUNT_EMAIL=
REVIEW_ACCOUNT_CODE=
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=postgresql://postgres:<password>@supabase-db-<service id>:5432/postgres
DIRECT_URL=postgresql://postgres:<password>@supabase-db-<service id>:5432/postgres
NEXT_PUBLIC_LOGIN_CODE_LENGTH=6
NEXT_PUBLIC_GOOGLE_AUTH=false
ENCRYPTION_KEY=
CRON_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
BUNNY_STREAM_LIBRARY_ID=
BUNNY_STREAM_API_KEY=
BUNNY_STREAM_TOKEN_KEY=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_PRIVATE_BUCKET=<id>-private
R2_PUBLIC_BUCKET=<id>-public
R2_PUBLIC_URL=
```

Then tick **Build Variable** on each (or at least on every `NEXT_PUBLIC_` and `R2_PUBLIC_URL`) and Redeploy.

## When something does not work

| What you see | Usual cause | Fix |
|---|---|---|
| Build fails: "Unknown customer: x" | `NEXT_PUBLIC_CUSTOMER` has a typo, or the folder is not on the branch being built. | Fix the name, or merge the folder to `main`. |
| Build fails saying a customer "is missing ..." | The customer folder is incomplete. | Fill in what it names in `customers/<id>/brand.js`. |
| Deploy log ends "Post-deployment command failed" with `DIRECT_URL` not found | Database variables missing. | Add `DATABASE_URL` and `DIRECT_URL`, Redeploy. |
| Post-deployment command fails: can't reach `supabase-db-...` | "Connect to Predefined Network" is off on the Supabase service, or the service is stopped, or the id in the address is wrong. | Turn it on, restart the service, check the id, Redeploy. |
| Every page shows an error (500) | Database or Supabase variables missing or wrong. | Check section 3; Coolify > the app > Logs shows the exact error. |
| Login: "Email is not set up on this server yet" | An `SMTP_` value is missing. | Section 6, then Restart. |
| Login: code never arrives | SMTP values wrong, or `SMTP_FROM`'s domain not verified in SES, or it went to spam. | App Logs show "sendEmail failed" with the reason. |
| Login: "There's no account with this email" | That email has never bought or signed up. On an academy, accounts are made by buying. | Use the email they bought with. The owner always gets a code. |
| Owner signs in but lands on My courses, not the dashboard | They are not `ACADEMY_OWNER_EMAIL`, or a school already exists under another account (e.g. our test account). | See README, "Owner email". |
| Code is accepted as wrong every time | `NEXT_PUBLIC_LOGIN_CODE_LENGTH` differs from the Supabase code length. | Both `6`; Redeploy. |
| Video upload says video is not set up | A `BUNNY_STREAM_` value is missing. | Section 7. |
| Videos don't play | Bunny library's Allowed referrers doesn't include the academy's domain, or the token key is wrong. | Bunny > library > Security. |
| PDF / file upload fails in the browser | The private bucket's CORS rule doesn't list the academy's address. | onboarding.md, R2 CORS. |
| Covers and photos upload but don't show | `R2_PUBLIC_URL` wrong, or changed without Redeploy. | Fix it and Redeploy. |
| Payment window doesn't open | `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` missing or wrong. | Section 5. |
| Paid, but access only arrives later or not at all for someone who closed the window | Webhook not set up, or `RAZORPAY_WEBHOOK_SECRET` differs from the one in Razorpay; scheduled tasks not set up. | Section 5 and 9. |
| Scheduled task shows 401 | `CRON_SECRET` missing or differs. | Section 4. |
