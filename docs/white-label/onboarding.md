# Onboarding a white-label academy

The checklist for setting up a new customer's academy. Read the [team guide](README.md) first: it explains
how customers, deployments and updates work. Values in `<angle brackets>` are per customer.

Each customer gets their own Coolify project with their own app and database, built from `main`. We keep
Bunny, Cloudflare R2 and AWS SES in our own accounts and invoice the customer for what they use.

## 0. Collect from the customer

- [ ] Academy domain, e.g. `courses.<their-domain>` or `learn.<their-domain>`
- [ ] The owner's sign-in email (becomes `ACADEMY_OWNER_EMAIL`)
- [ ] Legal business name, address, phone, support email
- [ ] Logo (ideally a wide one for the top bar, plus a square one), brand colours
- [ ] Terms, Privacy and Refund text, or approval of our drafts
- [ ] Their own Razorpay account (test keys now, live keys after Razorpay's review)
- [ ] Access to their DNS (or someone who can add records)

## 1. Customer folder (in the repo)

- [ ] `customers/<id>/brand.js` (copy `customers/astrohealer/`), pictures in `public/customers/<id>/`
- [ ] Register it in `customers/index.js`
- [ ] `NEXT_PUBLIC_CUSTOMER=<id> npm run build` passes; `npx vitest run` passes
- [ ] Merge to `main`

## 2. Video and files (our accounts)

Both run in **our** Bunny and Cloudflare accounts, one library and one pair of buckets per customer, so
their usage is counted separately and we can invoice them. Never put two customers in the same library or
bucket. Name everything after the customer folder `<id>`.

### Bunny Stream (lesson videos)

How the app uses it: the creator's browser uploads videos straight to Bunny; students watch in Bunny's
player through a link that expires after a few hours, made only after checking they have access. Three
settings: `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_KEY` (`src/lib/bunny.js`).

- [ ] dash.bunny.net > **Stream** > **+ Add Video Library**.
  - Name: `<id>` (e.g. `astrohealer`).
  - Replication regions: the main region **Asia (Singapore)** is enough for Indian students; add more only if
    the customer has many students abroad (each region costs storage).
- [ ] Open the library > **API**: copy
  - **Video Library ID** → `BUNNY_STREAM_LIBRARY_ID`
  - **API Key** → `BUNNY_STREAM_API_KEY` (server only; it can delete videos, so never share it)
- [ ] Library > **Security**:
  - Turn on **Embed view token authentication**, then copy the **Token authentication key** →
    `BUNNY_STREAM_TOKEN_KEY`. Without it anyone with a video link can watch it.
  - **Allowed referrers:** add `<academy-domain>` (and while testing, the Coolify test address). Leave it
    empty only if videos stop playing and you are still finding out why.
  - Leave **Direct play** and **MP4 fallback** off, so videos cannot be downloaded.
- [ ] Library > **Player**: set the player's primary colour to the customer's brand colour (`colors.600`) and
      turn off the parts they don't want (e.g. download button stays off).
- [ ] Library > **Encoding**: keep the defaults (240p to 1080p). 4K only if the customer pays for it.
- [ ] After the app is deployed: create a test course with a short video lesson. The upload should finish,
      show "processing", then play on the student page. Delete the test video afterwards.
- Usage for invoicing: the library's **Statistics** page (storage, bandwidth, minutes watched).

### Cloudflare R2 (lesson files and pictures)

How the app uses it (`src/lib/r2.js`):
- **Private bucket:** lesson PDFs, audio and images. Only reachable through links that expire, made after the
  access check. Browsers upload to it directly with a one-file link, so it needs a CORS rule.
- **Public bucket:** course covers, profile photos and pictures inside lesson text, served from a public
  address (`R2_PUBLIC_URL`).

- [ ] dash.cloudflare.com > **R2 Object Storage** > **Create bucket** `<id>-private`. Location: Automatic (or
      Asia-Pacific). Default storage class. Leave public access **off**.
- [ ] Create bucket `<id>-public`. Then its **Settings** > **Public access**:
  - Best: **Custom Domains** > connect `files.<their-domain>` (needs their DNS, so you can do this at step 5),
  - or for now: **R2.dev subdomain** > Allow. Copy the address (e.g. `https://pub-xxxx.r2.dev`).
  - That address, without a trailing `/`, is `R2_PUBLIC_URL`.
- [ ] `<id>-private` > **Settings** > **CORS Policy** > Add, with the academy's address (and the test address
      while testing):

  ```json
  [
    {
      "AllowedOrigins": ["https://<academy-domain>"],
      "AllowedMethods": ["PUT", "GET", "HEAD"],
      "AllowedHeaders": ["content-type"],
      "MaxAgeSeconds": 3600
    }
  ]
  ```

- [ ] R2 > **Manage R2 API Tokens** > **Create API token**:
  - Name `<id>-app`, permission **Object Read & Write**, **apply to specific buckets only**: `<id>-private` and
    `<id>-public`. No expiry.
  - Copy **Access Key ID** → `R2_ACCESS_KEY_ID`, **Secret Access Key** → `R2_SECRET_ACCESS_KEY` (shown once).
  - Our **Account ID** (R2 overview page, right side) → `R2_ACCOUNT_ID`.
- [ ] App settings: `R2_PRIVATE_BUCKET=<id>-private`, `R2_PUBLIC_BUCKET=<id>-public`, `R2_PUBLIC_URL`.
      `R2_PUBLIC_URL` is read when the app is built (pictures are only shown from that address), so after
      changing it **Redeploy**, not just Restart.
- [ ] After the app is deployed: upload a course cover (public bucket) and a PDF to a lesson (private bucket).
      Both should show; the PDF link should stop working after a while.
- Usage for invoicing: R2 > the bucket > **Metrics** (storage and operations).

## 3. Email (our AWS SES, not Plunk)

The app sends every email itself over SMTP (sign-in codes, receipts, course emails): `SMTP_*` in the app.
Supabase sends no email. We send through **our AWS SES account directly** (the same account Hashboard's
Plunk uses, but not through Plunk), from the **customer's own domain**, so students see mail from
`no-reply@<their-domain>`.

Use the SES region our account already sends from (the region Plunk's identities are in). Everything below
is in that region.

- [ ] AWS console > **Amazon SES** > **Identities** > **Create identity**:
  - Identity type **Domain**, domain `<their-domain>`.
  - Tick **Use a custom MAIL FROM domain**: `mail.<their-domain>`, behaviour on MX failure: use default.
  - DKIM: **Easy DKIM**, RSA 2048, DKIM signatures on.
  - Default configuration set: `<id>` (create it first: **Configuration sets** > Create, name `<id>`; it
    keeps bounces and complaints per customer).
- [ ] Send the customer the DNS records SES shows (Identity > **Publish DNS records**):
  - 3 DKIM **CNAME** records,
  - for `mail.<their-domain>`: one **MX** and one **TXT** (SPF) record,
  - a DMARC **TXT** record at `_dmarc.<their-domain>`: `v=DMARC1; p=none;` to start.
  - If their domain already has an SPF or DMARC record, they edit it rather than adding a second one.
- [ ] Wait until the identity shows **Verified** (minutes to a few hours after their DNS change).
- [ ] SMTP login: we keep **one** SMTP user for all academies (SES > **SMTP settings** > Create SMTP
      credentials, once, IAM user `academies-smtp`). Its username and password go in every academy. If it
      does not exist yet, create it and store the password in our password manager (shown once).
- [ ] App settings:
  - `SMTP_HOST` = the SMTP endpoint on SES > SMTP settings (e.g. `email-smtp.ap-south-1.amazonaws.com`)
  - `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS` from the SMTP user
  - `SMTP_FROM="<Their name> <no-reply@<their-domain>>"`
- [ ] After the school exists: dashboard > Settings > Emails, set **reply-to** to their support email, so
      replies go to them, not to `no-reply`.
- [ ] Test: sign in on the academy; the code email should arrive within a minute, not in spam. In Gmail,
      "Show original" should say SPF, DKIM and DMARC **PASS**.
- **Before their domain is verified** (e.g. a test deployment), SES refuses mail from their domain. Use a
  domain of ours that is already verified in `SMTP_FROM` for testing, and switch to theirs once verified.
- Usage for invoicing: the number of emails per academy is on the configuration set's metrics (and in the
  app's own email log).

## 4. Coolify project `<id>`

### Supabase (database, sign-in, live updates)

- [ ] New project `<id>` (Coolify > Projects > + Add), environment `production`.
- [ ] In it: + New > Service > Supabase. Don't start it yet.
- [ ] Edit Compose File: replace everything with [supabase-compose.yml](supabase-compose.yml) (our trimmed
      version: gateway, database, sign-in, live updates; 4 containers instead of 14). Save.
- [ ] Turn on **Connect to Predefined Network** on the service. The app then reaches the database at
      `supabase-db-<service id>` (the id is in the service's address bar).
- [ ] Never add a public `ports:` mapping to the database.
- [ ] Environment Variables of the service: `GOTRUE_SITE_URL` = `https://<academy-domain>`,
      `ADDITIONAL_REDIRECT_URLS` = `https://<academy-domain>/**`. (Email OTP length 6 and expiry 600 s, phone and
      Google sign-in off, are already in the compose file.) Leave the leftover variables of the removed parts
      alone.
- [ ] Start it. All four parts should show healthy.
- [ ] The gateway's address (the `supabase-kong` part; later `https://api.<academy-domain>`) is
      `NEXT_PUBLIC_SUPABASE_URL`.
- [ ] From the service's Environment Variables, copy for the app: `SERVICE_SUPABASEANON_KEY`,
      `SERVICE_SUPABASESERVICE_KEY`, `SERVICE_PASSWORD_POSTGRES`.

### The app

- [ ] + New > Application > Private repository (GitHub App) > `TriplehashRanchi/lernhaus-client`, branch
      `main`, build pack **Railpack**, port 3000.
- [ ] Domain `https://<academy-domain>` (Coolify's generated address is fine for testing).
- [ ] **Post-deployment command:** `npx prisma migrate deploy`. (Not the pre-deployment command: Coolify runs
      that in the old container, so it would run last version's migrations, and skips it on a first deploy.)
- [ ] Environment Variables, each ticked as a build variable too. Every setting, where its value comes from,
      and which ones to copy, change or make new: [environment.md](environment.md). Summary:

| Setting | Value |
|---|---|
| `NEXT_PUBLIC_CUSTOMER` | `<id>` (build time) |
| `ACADEMY_OWNER_EMAIL` | the owner's email |
| `NEXT_PUBLIC_SUPABASE_URL` | the gateway's address |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `SERVICE_SUPABASEANON_KEY` |
| `SUPABASE_SERVICE_ROLE_KEY` | `SERVICE_SUPABASESERVICE_KEY` |
| `DATABASE_URL`, `DIRECT_URL` | both `postgresql://postgres:<SERVICE_PASSWORD_POSTGRES>@supabase-db-<service id>:5432/postgres` |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` (new per customer) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`, `R2_PUBLIC_URL` | section 2, R2 |
| `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_KEY` | section 2, Bunny |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | section 3 |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | the customer's **test** keys first |
| `CRON_SECRET` | `openssl rand -hex 24` |
| `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL` | `https://<academy-domain>` |
| `NEXT_PUBLIC_LOGIN_CODE_LENGTH` | `6` |
| `NEXT_PUBLIC_GOOGLE_AUTH` | `false` |
| `ADMIN_EMAILS` | our own support email |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ENVIRONMENT` | optional, environment `<id>` |

- [ ] Deploy. The log should end with the post-deployment command and no "failed". The home page shows the
      login page with their logo.
- [ ] Add the customer to the table in [README.md](README.md#our-customers).

### Scheduled tasks (on the app)

Coolify > the app > Scheduled Tasks > Add. The command runs inside the app's container (which may not have
curl), so it uses node:

- [ ] Name `reconcile-orders`, frequency `*/10 * * * *`, command:
      `node -e "fetch('http://localhost:3000/api/cron/reconcile-orders',{headers:{authorization:'Bearer '+process.env.CRON_SECRET}}).then(r=>{console.log(r.status);process.exit(r.ok?0:1)})"`
- [ ] Name `automations`, frequency `*/15 * * * *`, the same command with `/api/cron/automations`.
- [ ] Run each once by hand: the log should show `200`.
- (Not `demo-reset`: academies have no demo.)

### Backups

- [ ] Coolify > the Supabase database > Backups: daily, to our R2 S3 destination (bucket `academy-backups`,
      folder `<id>`), keep 14.
- [ ] Restore one backup into a throwaway database and check the tables are there. Repeat every 3 months.
- [ ] Coolify notifications on for this project (deploy failed, container down).

## 5. Domain

- [ ] Customer adds DNS: `<academy-domain>` (and `api.<academy-domain>`) → our Coolify server's IP
      (`187.127.142.231`).
- [ ] Set the domains in Coolify: the app → `https://<academy-domain>`, the Supabase `supabase-kong` part →
      `https://api.<academy-domain>`. HTTPS certificates are issued once DNS points at the server.
- [ ] Update `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL` (app) and
      `GOTRUE_SITE_URL`, `ADDITIONAL_REDIRECT_URLS` (Supabase service). Restart the service, **Redeploy** the app.

## 6. Razorpay

- [ ] Webhook in the customer's Razorpay dashboard (test mode first): URL
      `https://<academy-domain>/api/webhooks/razorpay`, events `payment.captured`, `order.paid`,
      `refund.processed`, secret = `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Test purchase with a test card or UPI: access arrives, receipt email arrives from their domain.
- [ ] Owner refunds it from Orders: access is taken away.

## 7. Handover

- [ ] Owner signs in with `ACADEMY_OWNER_EMAIL`. The school is set up on that first sign-in from the customer
      folder (name, link, tagline): no form. They add courses and offers, and link the offer pages from their
      own website: that is where students buy.
- [ ] Check: the home page is the login page; Terms, Privacy, Refund, Contact pages show their details; an
      offer page shows the price and takes a test payment.
- [ ] Customer applies for Razorpay activation with `https://<academy-domain>`.
- [ ] After approval: swap in live keys and the live webhook secret, add the live webhook, redeploy, make one
      small real purchase and refund it.
